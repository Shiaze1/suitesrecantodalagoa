// Pagamentos de reservas (múltiplos por reserva), aplicação do estado real do provedor,
// confirmação automática, pagamento sem disponibilidade e estornos idempotentes.
// Independe do Next: o provedor entra por parâmetro (funções), para testes e automações.

import type { DetalheCobranca } from "../pagamento-tipos.ts";
import { agoraISO, eConflitoDeUnicidade, executar, lote, todas, uma, type BD } from "./bd.ts";
import { lerConfigReservas } from "./catalogo.ts";
import { buscarReserva, confirmarReserva, marcarDivergencia, recalcularPagamento } from "./reservas.ts";

export type Metodo = "pix" | "cartao" | "boleto" | "dinheiro" | "pix_direto" | "maquininha" | "transferencia" | "outro";
export const METODOS_MANUAIS: Metodo[] = ["dinheiro", "pix_direto", "maquininha", "transferencia", "outro"];

export type Pagamento = {
  id: number; reserva_id: number; referencia: string; provedor: string; metodo: Metodo; finalidade: string; provedor_id: string | null; status: string;
  valor: number; valor_recebido: number; valor_estornado: number; taxa_provedor: number | null; parcelas: number; juros: number; moeda: string;
  pix_copia_cola: string | null; url_pagamento: string | null; expira_em: string | null; pago_em: string | null; registrado_por: string | null; observacao: string; criado_em: string;
};

export async function pagamentosDaReserva(db: BD, reservaId: number) {
  return todas<Pagamento>(db, "SELECT * FROM pagamentos WHERE reserva_id = ? ORDER BY id", reservaId);
}

export async function criarPagamentoPendente(db: BD, p: { reservaId: number; codigo: string; provedor: "mercadopago" | "simulado"; metodo: Metodo; finalidade: "antecipado" | "saldo" | "extra"; valor: number; parcelas: number; expiraEm: string; por: string }) {
  const agora = agoraISO();
  for (let i = 0; i < 5; i++) {
    const n = ((await uma<{ n: number }>(db, "SELECT COUNT(*) AS n FROM pagamentos WHERE reserva_id = ?", p.reservaId))?.n ?? 0) + 1 + i;
    const referencia = `SRL-${p.codigo}-${n}`;
    try {
      await executar(
        db,
        `INSERT INTO pagamentos (reserva_id, referencia, provedor, metodo, finalidade, status, valor, parcelas, expira_em, registrado_por, criado_em, atualizado_em)
         VALUES (?, ?, ?, ?, ?, 'pendente', ?, ?, ?, ?, ?, ?)`,
        p.reservaId, referencia, p.provedor, p.metodo, p.finalidade, p.valor, p.parcelas, p.expiraEm, p.por, agora, agora,
      );
      return (await uma<Pagamento>(db, "SELECT * FROM pagamentos WHERE referencia = ?", referencia))!;
    } catch (e) {
      if (!eConflitoDeUnicidade(e)) throw e;
    }
  }
  throw new Error("Não foi possível gerar a referência do pagamento.");
}

export async function registrarCobranca(db: BD, id: number, c: { provedorId: string; pix?: string; url?: string; expiraEm?: string }) {
  await executar(db, "UPDATE pagamentos SET provedor_id = ?, pix_copia_cola = ?, url_pagamento = ?, expira_em = COALESCE(?, expira_em), atualizado_em = ? WHERE id = ?", c.provedorId, c.pix ?? null, c.url ?? null, c.expiraEm ?? null, agoraISO(), id);
}

export async function falharCobranca(db: BD, id: number, motivo: string) {
  await executar(db, "UPDATE pagamentos SET status = 'cancelado', observacao = ?, atualizado_em = ? WHERE id = ? AND status = 'pendente'", motivo.slice(0, 500), agoraISO(), id);
}

export type Estornador = (provedorId: string, valor: number, chave: string) => Promise<void>;

export type Efeito =
  | { tipo: "confirmada"; reservaId: number }
  | { tipo: "pagamento_recebido"; reservaId: number; valor: number }
  | { tipo: "sem_disponibilidade"; reservaId: number }
  | { tipo: "pago_em_cancelada"; reservaId: number }
  | { tipo: "divergencia"; reservaId: number; texto: string }
  | { tipo: "estorno_concluido"; reservaId: number; valor: number }
  | { tipo: "contestacao"; reservaId: number };

// Depois de qualquer mudança em pagamentos: recalcula a reserva e confirma se o antecipado foi atingido.
export async function aposMudancaPagamento(db: BD, reservaId: number, estornar: Estornador | null, agora?: Date): Promise<Efeito[]> {
  const efeitos: Efeito[] = [];
  await recalcularPagamento(db, reservaId);
  const r = await buscarReserva(db, { id: reservaId });
  if (!r) return efeitos;
  const cfg = await lerConfigReservas(db);
  const exigido = r.valorAntecipado;
  if (["pendente", "expirada", "provisoria"].includes(r.statusReserva) && r.valorPago > 0 && r.valorPago >= exigido) {
    if (r.statusReserva === "expirada" && !cfg.confirmarPagamentoTardio) {
      await semDisponibilidade(db, reservaId, "Pagamento recebido após o prazo (confirmação tardia desligada).", estornar, efeitos);
      return efeitos;
    }
    const res = await confirmarReserva(db, reservaId, agora);
    if (res === "confirmada") efeitos.push({ tipo: "confirmada", reservaId });
    else if (res === "sem_disponibilidade") await semDisponibilidade(db, reservaId, "Pagamento recebido sem disponibilidade: as noites já tinham sido vendidas.", estornar, efeitos);
    else if (res === "cancelada") await semDisponibilidade(db, reservaId, "Pagamento recebido em reserva cancelada.", estornar, efeitos);
  } else if (r.statusReserva === "cancelada" && r.valorPago > 0 && !r.divergencia) {
    await semDisponibilidade(db, reservaId, "Pagamento recebido em reserva cancelada.", estornar, efeitos);
    efeitos.push({ tipo: "pago_em_cancelada", reservaId });
  }
  return efeitos;
}

async function semDisponibilidade(db: BD, reservaId: number, texto: string, estornar: Estornador | null, efeitos: Efeito[]) {
  await marcarDivergencia(db, reservaId, texto);
  efeitos.push({ tipo: "sem_disponibilidade", reservaId });
  // Inicia o estorno integral do que foi recebido online; manual fica para o financeiro.
  for (const p of await pagamentosDaReserva(db, reservaId)) {
    const saldo = p.valor_recebido - (await valorComprometido(db, p.id));
    if (saldo > 0 && p.provedor !== "manual") {
      await solicitarEstorno(db, { pagamentoId: p.id, valor: saldo, motivo: texto, por: "sistema", estornar });
    }
  }
}

// Aplica o estado real de uma cobrança (consultada na API do provedor) ao pagamento correspondente.
export async function aplicarDetalhe(db: BD, det: DetalheCobranca, opt: { contaEsperada: string | null; estornar: Estornador | null; agora?: Date }): Promise<{ pagamento: Pagamento | null; efeitos: Efeito[]; resultado: string }> {
  const p = det.referencia
    ? await uma<Pagamento>(db, "SELECT * FROM pagamentos WHERE referencia = ?", det.referencia)
    : await uma<Pagamento>(db, "SELECT * FROM pagamentos WHERE provedor_id = ?", det.id);
  if (!p) return { pagamento: null, efeitos: [], resultado: "referência desconhecida (não pertence à Suítes Recanto da Lagoa)" };
  const efeitos: Efeito[] = [];
  const agora = agoraISO(opt.agora);
  // Validações de segurança: moeda, conta recebedora e valor.
  const problemas: string[] = [];
  if (det.moeda !== "BRL") problemas.push(`moeda ${det.moeda}`);
  if (opt.contaEsperada && det.contaId && det.contaId !== opt.contaEsperada) problemas.push(`conta recebedora ${det.contaId}`);
  if (det.pago && det.valor !== p.valor) problemas.push(`valor ${det.valor} ≠ ${p.valor}`);
  if (problemas.length && det.pago) {
    const texto = `Divergência no pagamento ${p.referencia}: ${problemas.join(", ")}.`;
    await executar(db, "UPDATE pagamentos SET provedor_id = ?, observacao = ?, atualizado_em = ? WHERE id = ?", det.id, texto, agora, p.id);
    await marcarDivergencia(db, p.reserva_id, texto);
    return { pagamento: p, efeitos: [{ tipo: "divergencia", reservaId: p.reserva_id, texto }], resultado: texto };
  }
  // Eventos fora de ordem: um estado "não pago" nunca desfaz um pagamento já recebido
  // (devolução e contestação chegam como pago=true com estornos/contestação).
  if (!det.pago && p.valor_recebido > 0) return { pagamento: p, efeitos: [], resultado: `ignorado: estado antigo (${det.status}) após pagamento aprovado` };
  const estornado = det.devolvidaTotal ? det.valor : det.estornos.filter((e) => e.concluido).reduce((t, e) => t + e.valor, 0);
  let status = p.status;
  if (det.pago) status = det.contestacao ? "contestado" : estornado >= det.valor ? "estornado" : estornado > 0 ? "estornado_parcial" : "aprovado";
  else if (det.recusado && p.status === "pendente") status = "recusado";
  const antes = p.status;
  const recebidoAntes = p.valor_recebido;
  await executar(
    db,
    `UPDATE pagamentos SET provedor_id = ?, status = ?, valor_recebido = ?, valor_estornado = ?, taxa_provedor = COALESCE(?, taxa_provedor), parcelas = ?,
       pago_em = CASE WHEN ? = 1 THEN COALESCE(pago_em, ?) ELSE pago_em END, atualizado_em = ? WHERE id = ?`,
    det.id, status, det.pago ? det.valor : 0, estornado, det.taxa, det.parcelas, det.pago ? 1 : 0, agora, agora, p.id,
  );
  // Estornos pedidos pelo site que o provedor já concluiu.
  const pedidos = await todas<{ id: number; valor: number }>(db, "SELECT id, valor FROM estornos WHERE pagamento_id = ? AND status = 'solicitado' ORDER BY id", p.id);
  let concluidoAntes = (await uma<{ v: number }>(db, "SELECT COALESCE(SUM(valor),0) AS v FROM estornos WHERE pagamento_id = ? AND status = 'concluido'", p.id))?.v ?? 0;
  for (const e of pedidos) {
    if (concluidoAntes + e.valor <= estornado) {
      concluidoAntes += e.valor;
      await executar(db, "UPDATE estornos SET status = 'concluido', concluido_em = ? WHERE id = ?", agora, e.id);
      efeitos.push({ tipo: "estorno_concluido", reservaId: p.reserva_id, valor: e.valor });
    }
  }
  if (det.contestacao && antes !== "contestado") {
    await marcarDivergencia(db, p.reserva_id, `Contestação (chargeback) no pagamento ${p.referencia}.`);
    efeitos.push({ tipo: "contestacao", reservaId: p.reserva_id });
  }
  if (det.pago && recebidoAntes === 0) efeitos.push({ tipo: "pagamento_recebido", reservaId: p.reserva_id, valor: det.valor });
  efeitos.push(...(await aposMudancaPagamento(db, p.reserva_id, opt.estornar, opt.agora)));
  return { pagamento: { ...p, status }, efeitos, resultado: `${antes} → ${status}` };
}

export async function registrarPagamentoManual(db: BD, d: { reservaId: number; codigo: string; metodo: Metodo; valor: number; observacao: string; por: string; finalidade?: "antecipado" | "saldo" | "extra" }) {
  if (!METODOS_MANUAIS.includes(d.metodo)) throw new Error("Forma de pagamento manual inválida.");
  if (!Number.isInteger(d.valor) || d.valor <= 0) throw new Error("Valor inválido.");
  const agora = agoraISO();
  const n = ((await uma<{ n: number }>(db, "SELECT COUNT(*) AS n FROM pagamentos WHERE reserva_id = ?", d.reservaId))?.n ?? 0) + 1;
  await executar(
    db,
    `INSERT INTO pagamentos (reserva_id, referencia, provedor, metodo, finalidade, status, valor, valor_recebido, pago_em, registrado_por, observacao, criado_em, atualizado_em)
     VALUES (?, ?, 'manual', ?, ?, 'aprovado', ?, ?, ?, ?, ?, ?, ?)`,
    d.reservaId, `SRL-${d.codigo}-M${n}-${Date.now().toString(36)}`, d.metodo, d.finalidade ?? "saldo", d.valor, d.valor, agora, d.por, d.observacao, agora, agora,
  );
  return aposMudancaPagamento(db, d.reservaId, null);
}

// Valor já estornado ou com estorno em andamento.
async function valorComprometido(db: BD, pagamentoId: number) {
  return (await uma<{ v: number }>(db, "SELECT COALESCE(SUM(valor),0) AS v FROM estornos WHERE pagamento_id = ? AND status IN ('solicitado','concluido','manual')", pagamentoId))?.v ?? 0;
}

export type ResultadoEstorno = { ok: true; estornoId: number } | { ok: false; mensagem: string };

// Estorno idempotente: a chave única (pagamento + valor já comprometido + valor) impede que
// duas solicitações simultâneas gerem dois estornos.
export async function solicitarEstorno(db: BD, e: { pagamentoId: number; valor: number; motivo: string; por: string; estornar: Estornador | null }): Promise<ResultadoEstorno> {
  const p = await uma<Pagamento>(db, "SELECT * FROM pagamentos WHERE id = ?", e.pagamentoId);
  if (!p) return { ok: false, mensagem: "Pagamento não encontrado." };
  if (!["aprovado", "estornado_parcial", "contestado"].includes(p.status)) return { ok: false, mensagem: "Somente pagamentos aprovados podem ser estornados." };
  if (!Number.isInteger(e.valor) || e.valor <= 0) return { ok: false, mensagem: "Valor de estorno inválido." };
  const comprometido = await valorComprometido(db, p.id);
  if (e.valor > p.valor_recebido - comprometido) return { ok: false, mensagem: "Valor maior que o saldo estornável deste pagamento." };
  const manual = p.provedor === "manual" || p.provedor === "simulado";
  const chave = `estorno:${p.id}:${comprometido}:${e.valor}`;
  const agora = agoraISO();
  try {
    await executar(db, "INSERT INTO estornos (pagamento_id, reserva_id, valor, status, chave, motivo, solicitado_por, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", p.id, p.reserva_id, e.valor, manual ? "manual" : "solicitado", chave, e.motivo, e.por, agora);
  } catch (err) {
    if (eConflitoDeUnicidade(err)) return { ok: false, mensagem: "Já existe um estorno idêntico em andamento para este pagamento." };
    throw err;
  }
  const est = (await uma<{ id: number }>(db, "SELECT id FROM estornos WHERE chave = ?", chave))!;
  if (manual) {
    // Devolução feita fora do provedor (dinheiro, Pix direto…) ou simulada: registra como concluída.
    await lote(db, [
      ["UPDATE estornos SET concluido_em = ? WHERE id = ?", agora, est.id],
      [`UPDATE pagamentos SET valor_estornado = valor_estornado + ?, status = CASE WHEN valor_estornado + ? >= valor_recebido THEN 'estornado' ELSE 'estornado_parcial' END, atualizado_em = ? WHERE id = ?`, e.valor, e.valor, agora, p.id],
    ]);
    await recalcularPagamento(db, p.reserva_id);
    return { ok: true, estornoId: est.id };
  }
  if (!e.estornar || !p.provedor_id) {
    await executar(db, "UPDATE estornos SET status = 'falhou', erro = ?, chave = chave || ':falhou:' || id WHERE id = ?", "Provedor indisponível para estorno automático.", est.id);
    return { ok: false, mensagem: "Estorno automático indisponível: realize pelo painel do provedor e registre manualmente." };
  }
  try {
    await e.estornar(p.provedor_id, e.valor, chave);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await executar(db, "UPDATE estornos SET status = 'falhou', erro = ?, chave = chave || ':falhou:' || id WHERE id = ?", msg.slice(0, 500), est.id);
    return { ok: false, mensagem: `O provedor recusou o estorno: ${msg}` };
  }
  return { ok: true, estornoId: est.id };
}

// Cobranças pendentes vencidas (para conciliação/cancelamento pelo agendamento).
export async function pendentesVencidos(db: BD, agora = agoraISO()) {
  return todas<Pagamento>(db, "SELECT * FROM pagamentos WHERE status = 'pendente' AND expira_em IS NOT NULL AND expira_em < ? LIMIT 200", agora);
}
