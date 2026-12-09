import "server-only";
import { auditar, SISTEMA } from "./auditoria";
import { enviarEventoServidor } from "./meta";
import { banco, obterConfigReservas } from "./db";
import { ambiente, enderecoSiteObrigatorio } from "./env";
import { agoraISO, executar, todas, uma } from "./motor/bd";
import { aplicarDetalhe, criarPagamentoPendente, falharCobranca, pagamentosDaReserva, registrarCobranca, registrarPagamentoManual, solicitarEstorno, type Efeito, type Estornador, type Metodo, type Pagamento } from "./motor/pagamentos";
import { buscarReserva } from "./motor/reservas";
import { notificar } from "./notificacoes";
import { contaRecebedoraEsperada, ErroPagamento, provedor, simularAprovacao, type DetalheCobranca } from "./pagamento";
import { opcoesParcelamento } from "./parcelamento";

async function estornador(): Promise<Estornador | null> {
  try {
    const p = await provedor();
    return (id, valor, chave) => p.estornar(id, valor, chave);
  } catch {
    return null;
  }
}

// Efeitos de negócio → notificações e auditoria (idempotentes).
export async function processarEfeitos(efeitos: Efeito[]) {
  for (const e of efeitos) {
    await auditar(SISTEMA, `pagamento.${e.tipo}`, `reserva ${e.reservaId}`, undefined, e);
    if (e.tipo === "confirmada") {
      await notificar("confirmacao", e.reservaId);
      // Meta: Purchase pelo servidor (essencial no Pix, confirmado por webhook), com o mesmo event_id do navegador.
      await enviarEventoServidor("Purchase", e.reservaId).catch((x) => console.error("[meta] purchase", x));
    }
    else if (e.tipo === "pagamento_recebido") await notificar("pagamento_aprovado", e.reservaId, String(e.valor));
    else if (e.tipo === "sem_disponibilidade") await notificar("sem_disponibilidade", e.reservaId);
    else if (e.tipo === "estorno_concluido") await notificar("estorno", e.reservaId, String(e.valor));
  }
}

export async function aplicarCobranca(det: DetalheCobranca) {
  const db = await banco();
  const r = await aplicarDetalhe(db, det, { contaEsperada: await contaRecebedoraEsperada(), estornar: await estornador() });
  await processarEfeitos(r.efeitos);
  return r;
}

export type InicioPagamento = { ok: true; pagamento: Pagamento } | { ok: false; erro: string };

// Inicia (ou reaproveita) a cobrança online de uma reserva. O valor vem SEMPRE do servidor.
export async function iniciarPagamentoOnline(codigo: string, metodo: "pix" | "cartao" | "boleto", parcelas: number): Promise<InicioPagamento> {
  const db = await banco();
  const cfg = await obterConfigReservas();
  const r = await buscarReserva(db, { codigo });
  if (!r) return { ok: false, erro: "Reserva não encontrada." };
  if (!cfg.metodos[metodo]) return { ok: false, erro: "Forma de pagamento indisponível." };
  const pendenteDeReserva = r.statusReserva === "pendente";
  const saldo = r.total - r.valorPago;
  if (r.statusReserva === "cancelada" || r.statusReserva === "expirada") return { ok: false, erro: "Esta reserva não está mais ativa. Faça uma nova reserva." };
  if (r.divergencia) return { ok: false, erro: "Há uma pendência financeira nesta reserva. Fale conosco." };
  const valor = pendenteDeReserva ? Math.max(0, r.valorAntecipado - r.valorPago) : saldo;
  if (valor <= 0) return { ok: false, erro: "Não há valor a pagar nesta reserva." };
  const finalidade = pendenteDeReserva ? "antecipado" : "saldo";
  if (metodo === "cartao") {
    const ok = opcoesParcelamento(valor, cfg).some((o) => o.parcelas === parcelas);
    if (!ok) parcelas = 1;
  } else parcelas = 1;

  // Reaproveita cobrança pendente equivalente (mesmo método/valor) ainda válida — evita cobranças duplicadas.
  const existentes = await pagamentosDaReserva(db, r.id);
  const reaproveitar = existentes.find((p) => p.status === "pendente" && p.metodo === metodo && p.valor === valor && p.parcelas === parcelas && p.provedor_id && p.expira_em && p.expira_em > agoraISO(new Date(Date.now() + 5 * 60_000)));
  if (reaproveitar) return { ok: true, pagamento: reaproveitar };

  let prov;
  let site: string;
  try {
    prov = await provedor();
    site = await enderecoSiteObrigatorio();
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : "Pagamento indisponível." };
  }
  const minutos = metodo === "pix" ? cfg.minutosBloqueioPix : cfg.minutosBloqueioCartao;
  const expiraCobranca = pendenteDeReserva && r.expiraEm ? new Date(r.expiraEm) : new Date(Date.now() + minutos * 60_000);
  const p = await criarPagamentoPendente(db, { reservaId: r.id, codigo: r.codigo, provedor: prov.simulado ? "simulado" : "mercadopago", metodo, finalidade, valor, parcelas, expiraEm: expiraCobranca.toISOString(), por: "site" });
  const notificacao = /^https:\/\//.test(site) ? `${site}/api/webhooks/mercadopago` : undefined;
  const descricao = `Hospedagem ${r.codigo} · ${r.noites} noite(s) · Suítes Recanto da Lagoa`;
  const pagador = { nome: r.hospede.nome, email: r.hospede.email, documento: r.hospede.documento };
  try {
    const c = metodo === "pix"
      ? await prov.criarPix({ referencia: p.referencia, valor, descricao, pagador, expiraEm: expiraCobranca, notificacao })
      : await prov.criarCheckout({ referencia: p.referencia, valor, descricao, pagador, metodo, parcelas, expiraEm: expiraCobranca, voltar: `${site}/pagamento/${r.codigo}`, notificacao });
    await registrarCobranca(db, p.id, { provedorId: c.id, pix: c.pixCopiaECola, url: c.url, expiraEm: c.expiraEm });
  } catch (e) {
    const msg = e instanceof ErroPagamento ? e.message : "Falha ao gerar a cobrança.";
    await falharCobranca(db, p.id, msg);
    await auditar(SISTEMA, "pagamento.falha_cobranca", `reserva ${r.codigo}`, undefined, { referencia: p.referencia }, msg);
    return { ok: false, erro: "Não foi possível gerar a cobrança agora. Tente novamente em instantes ou escolha outra forma de pagamento." };
  }
  return { ok: true, pagamento: (await uma<Pagamento>(db, "SELECT * FROM pagamentos WHERE id = ?", p.id))! };
}

// Consulta direta no provedor (botão "Já paguei", retorno do Checkout Pro e conciliação).
// Nunca confirma só porque o cliente voltou para a página: sempre lê o pagamento na API.
export async function conferirPagamentos(reservaId: number) {
  const db = await banco();
  let prov;
  try {
    prov = await provedor();
  } catch {
    return [];
  }
  if (prov.simulado) return [];
  const feitos: string[] = [];
  for (const p of await pagamentosDaReserva(db, reservaId)) {
    if (p.provedor !== "mercadopago" || !["pendente", "aprovado", "estornado_parcial", "contestado"].includes(p.status)) continue;
    try {
      const det = (p.provedor_id && !p.provedor_id.startsWith("pref:") ? await prov.detalhar(p.provedor_id) : null) ?? (await prov.buscarPorReferencia(p.referencia));
      if (det) feitos.push(`${p.referencia}: ${(await aplicarCobranca(det)).resultado}`);
    } catch (e) {
      feitos.push(`${p.referencia}: erro ${e instanceof Error ? e.message : e}`);
    }
  }
  return feitos;
}

// Botão "Simular pagamento" — exclusivo de desenvolvimento/homologação.
export async function simularPagamento(codigo: string) {
  if ((await ambiente()) === "producao") throw new Error("Simulação desabilitada em produção.");
  const db = await banco();
  const r = await buscarReserva(db, { codigo });
  if (!r) throw new Error("Reserva não encontrada.");
  const p = (await pagamentosDaReserva(db, r.id)).filter((x) => x.status === "pendente").at(-1);
  if (!p) throw new Error("Nenhuma cobrança pendente para simular.");
  return aplicarCobranca(simularAprovacao(p.referencia, p.valor));
}

// Recebe o aviso (webhook) do Mercado Pago: autentica, registra uma vez e aplica o estado consultado na API.
export async function receberAviso(req: Request): Promise<Response> {
  let prov;
  try {
    prov = await provedor();
  } catch {
    return new Response("Pagamento não configurado.", { status: 503 });
  }
  const aviso = await prov.lerAviso(req).catch((e) => {
    console.error("[webhook] erro ao ler aviso", e);
    return "erro" as const;
  });
  if (aviso === "erro") return new Response("Falha ao consultar o provedor.", { status: 500 }); // provedor tenta de novo
  if (!aviso) return new Response("Aviso não autorizado.", { status: 401 });
  if (aviso === "ignorar") return Response.json({ ok: true });
  const db = await banco();
  const novo = await executar(db, "INSERT OR IGNORE INTO eventos_pagamento (id, provedor, evento, provedor_pagamento_id, recebido_em) VALUES (?, 'mercadopago', ?, ?, ?)", aviso.eventoId, aviso.evento, aviso.cobranca.id, agoraISO());
  if (!novo.meta.changes) {
    const antes = await uma<{ processado_em: string | null }>(db, "SELECT processado_em FROM eventos_pagamento WHERE id = ?", aviso.eventoId);
    if (antes?.processado_em) return Response.json({ ok: true, duplicado: true });
  }
  const r = await aplicarCobranca(aviso.cobranca);
  await executar(db, "UPDATE eventos_pagamento SET processado_em = ?, resultado = ? WHERE id = ?", agoraISO(), r.resultado.slice(0, 500), aviso.eventoId);
  return Response.json({ ok: true });
}

// Conciliação automática (agendamento): pendentes recentes e pagamentos com estorno em andamento.
export async function conciliar(limite = 50) {
  const db = await banco();
  const reservas = await todas<{ reserva_id: number }>(
    db,
    `SELECT DISTINCT reserva_id FROM pagamentos WHERE provedor = 'mercadopago' AND (
       (status = 'pendente' AND criado_em > ?) OR id IN (SELECT pagamento_id FROM estornos WHERE status = 'solicitado'))
     LIMIT ?`,
    new Date(Date.now() - 3 * 86_400_000).toISOString(), limite,
  );
  const saida: string[] = [];
  for (const x of reservas) saida.push(...(await conferirPagamentos(x.reserva_id)));
  // Cobranças pendentes muito antigas e reservas já expiradas: cancela no provedor quando suportado.
  const velhas = await todas<Pagamento>(db, "SELECT p.* FROM pagamentos p JOIN reservas r ON r.id = p.reserva_id WHERE p.status = 'pendente' AND p.expira_em < ? AND r.status_reserva IN ('expirada','cancelada') LIMIT 50", agoraISO());
  if (velhas.length) {
    let prov;
    try {
      prov = await provedor();
    } catch {
      prov = null;
    }
    for (const p of velhas) {
      if (prov && !prov.simulado && p.provedor_id) await prov.descartar(p.provedor_id).catch(() => {});
      await executar(db, "UPDATE pagamentos SET status = 'expirado', atualizado_em = ? WHERE id = ? AND status = 'pendente'", agoraISO(), p.id);
    }
    saida.push(`${velhas.length} cobrança(s) expirada(s)`);
  }
  return saida;
}

// Pagamento recebido fora do site (dinheiro, Pix direto, maquininha…), lançado no painel.
export async function lancarPagamentoManual(d: Parameters<typeof registrarPagamentoManual>[1]) {
  const efeitos = await registrarPagamentoManual(await banco(), d);
  await processarEfeitos(efeitos);
  return efeitos;
}

// Estorno pelo painel: online via provedor (idempotente) ou registro de devolução manual.
export async function estornarPagamento(pagamentoId: number, valor: number, motivo: string, por: string) {
  const r = await solicitarEstorno(await banco(), { pagamentoId, valor, motivo, por, estornar: await estornador() });
  if (r.ok) await auditar({ tipo: "usuario", nome: por }, "pagamento.estorno_solicitado", `pagamento ${pagamentoId}`, undefined, { valor, motivo });
  return r;
}

export type { Metodo };
