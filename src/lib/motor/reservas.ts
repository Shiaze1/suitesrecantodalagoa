// Ciclo de vida da reserva: criação (com bloqueio atômico das noites), confirmação (inclusive
// pagamento tardio, readquirindo as noites), alteração de período/troca de suíte/extensão,
// cancelamento, check-in, check-out e no-show.
//
// Estados independentes (nunca um campo só):
//   status_reserva  provisoria | pendente | confirmada | cancelada | expirada
//   status_pagamento nao_pago | parcial | pago | estornado_parcial | estornado | divergente | nao_aplicavel
//   status_estadia   aguardando | hospedado | finalizada | nao_compareceu
//   suites.status_operacional (limpeza/manutenção) é da UNIDADE, não da reserva.

import { HORA_CHECKIN_FALLBACK, HORA_CHECKOUT_FALLBACK } from "../hospedagem/config.ts";
import { diferencaDias, hojeNoFuso } from "../hospedagem/datas.ts";
import { agoraISO, eConflitoDeOcupacao, gerarCodigo, lote, todas, uma, type BD, type Instrucao, type Valor } from "./bd.ts";
import { lerConfigReservas } from "./catalogo.ts";
import type { Cotacao } from "./cotacao.ts";
import { liberarVencidas, ocuparParaReserva } from "./inventario.ts";

export type DadosHospede = {
  id?: number | null; // hóspede já cadastrado escolhido no painel
  nome: string;
  email?: string | null;
  telefone?: string | null;
  whatsapp?: string | null;
  documentoTipo?: "cpf" | "passaporte" | "rg" | "outro" | null;
  documento?: string | null;
  nacionalidade?: string | null;
};

export type NovaReserva = {
  cotacao: Cotacao;
  hospede: DadosHospede;
  canal: string;
  tipo?: "normal" | "cortesia" | "uso_proprio";
  status: "pendente" | "confirmada" | "provisoria";
  expiraEm?: string | null; // obrigatório para "pendente" (bloqueio temporário)
  criadaPor: string;
  observacoesCliente?: string;
  observacoesInternas?: string;
  codigoExterno?: string | null;
  totalNegociado?: { total: number; motivo: string } | null; // preço especial do painel (com justificativa)
  antecipadoNegociado?: number | null;
  ipHash?: string | null;
  politicas?: { slug: string; versao: number; titulo: string; resumo: string }[];
  agora?: Date;
};

export type ResultadoCriacao = { ok: true; codigo: string; id: number } | { ok: false; motivo: "indisponivel" | "invalido"; mensagem: string };

function snapshot(n: NovaReserva, total: number, antecipado: number) {
  const c = n.cotacao;
  return JSON.stringify({
    versao: 1,
    registradoEm: agoraISO(n.agora),
    checkin: c.checkin,
    checkout: c.checkout,
    noites: c.noites,
    horaCheckin: c.cfg.horaCheckin ?? HORA_CHECKIN_FALLBACK,
    horaCheckout: c.cfg.horaCheckout ?? HORA_CHECKOUT_FALLBACK,
    unidades: c.unidades.map((u) => ({
      suiteId: u.suite.id, numero: u.suite.numero, nome: u.suite.nome, categoriaId: u.suite.categoriaId,
      adultos: u.adultos, idadesCriancas: u.idadesCriancas, diarias: u.diarias, subtotal: u.subtotal,
    })),
    orcamento: c.orcamento,
    totalNegociado: n.totalNegociado ?? null,
    total,
    antecipado,
    modeloPagamento: c.cfg.modeloPagamento,
    sinalBps: c.cfg.sinalBps,
    politicaCriancas: c.cfg.politicaCriancas,
    politicas: n.politicas ?? [],
  });
}

async function hospedeExistente(db: BD, h: DadosHospede) {
  if (h.id) return h.id;
  if (!h.email) return null;
  // Só reaproveita com coincidência forte (e-mail + documento, ou e-mail + nome idêntico). Nomes iguais nunca bastam.
  const doc = h.documento?.replace(/\W/g, "") || null;
  const r = doc
    ? await uma<{ id: number }>(db, "SELECT id FROM hospedes WHERE lower(email) = lower(?) AND documento = ? AND anonimizado_em IS NULL ORDER BY id DESC LIMIT 1", h.email, doc)
    : await uma<{ id: number }>(db, "SELECT id FROM hospedes WHERE lower(email) = lower(?) AND lower(nome) = lower(?) AND anonimizado_em IS NULL ORDER BY id DESC LIMIT 1", h.email, h.nome.trim());
  return r?.id ?? null;
}

export async function criarReserva(db: BD, n: NovaReserva): Promise<ResultadoCriacao> {
  const c = n.cotacao;
  const agora = agoraISO(n.agora);
  if (n.status === "pendente" && !n.expiraEm) return { ok: false, motivo: "invalido", mensagem: "Reserva pendente exige prazo de expiração." };
  if (n.totalNegociado && !n.totalNegociado.motivo.trim()) return { ok: false, motivo: "invalido", mensagem: "Informe a justificativa do preço negociado." };
  const tipo = n.tipo ?? "normal";
  const o = c.orcamento;
  const total = tipo !== "normal" ? 0 : n.totalNegociado ? Math.max(0, Math.round(n.totalNegociado.total)) : o.total;
  const antecipado = tipo !== "normal" ? 0 : n.antecipadoNegociado != null ? Math.min(total, Math.max(0, n.antecipadoNegociado)) : n.totalNegociado ? Math.min(total, o.antecipado) : o.antecipado;
  const descontos = n.totalNegociado ? Math.max(0, o.total - total) + o.totalDescontos : o.totalDescontos;
  const pessoas = c.unidades.reduce((t, u) => ({ a: t.a + u.adultos, c: t.c + u.idadesCriancas.length }), { a: 0, c: 0 });
  const idades = c.unidades.flatMap((u) => u.idadesCriancas);
  const doc = n.hospede.documento?.replace(/\W/g, "") || null;
  const idExistente = await hospedeExistente(db, n.hospede);

  for (let tentativa = 0; tentativa < 3; tentativa++) {
    const codigo = gerarCodigo();
    const instr: Instrucao[] = [...liberarVencidas(agora)];
    if (!idExistente) {
      instr.push([
        `INSERT INTO hospedes (nome, email, telefone, whatsapp, documento_tipo, documento, nacionalidade, criado_em, atualizado_em)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        n.hospede.nome.trim(), n.hospede.email?.trim().toLowerCase() || null, n.hospede.telefone || null, n.hospede.whatsapp || null,
        doc ? (n.hospede.documentoTipo ?? "cpf") : null, doc, n.hospede.nacionalidade || null, agora, agora,
      ]);
    }
    const statusPagamento = tipo !== "normal" || total === 0 ? "nao_aplicavel" : "nao_pago";
    instr.push([
      `INSERT INTO reservas (codigo, hospede_id, checkin, checkout, noites, adultos, criancas, idades_criancas, status_reserva, status_pagamento, tipo,
         canal_id, codigo_externo, subtotal, descontos, taxas, servicos, total, valor_antecipado, modelo_pagamento, cupom_codigo, condicoes,
         preco_negociado_motivo, observacoes_cliente, observacoes_internas, expira_em, criada_em, confirmada_em, criada_por, atualizada_em, ip_hash)
       VALUES (?, ${idExistente ? "?" : "last_insert_rowid()"}, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      codigo, ...(idExistente ? [idExistente] : []), c.checkin, c.checkout, c.noites, pessoas.a, pessoas.c, JSON.stringify(idades),
      n.status, statusPagamento, tipo, n.canal, n.codigoExterno || null, o.subtotal, descontos, o.totalTaxas, o.totalServicos, total, antecipado,
      c.cfg.modeloPagamento, c.cupom?.codigo ?? null, snapshot(n, total, antecipado), n.totalNegociado?.motivo ?? null,
      n.observacoesCliente ?? "", n.observacoesInternas ?? "", n.status === "pendente" ? n.expiraEm! : null, agora,
      n.status === "confirmada" ? agora : null, n.criadaPor, agora, n.ipHash ?? null,
    ] as Instrucao);
    const ref = "(SELECT id FROM reservas WHERE codigo = ?)";
    for (const u of c.unidades) {
      instr.push([`INSERT INTO reservas_unidades (reserva_id, suite_id, adultos, criancas, valor) VALUES (${ref}, ?, ?, ?, ?)`, codigo, u.suite.id, u.adultos, u.idadesCriancas.length, u.subtotal]);
      for (const d of u.diarias) {
        instr.push([`INSERT INTO reservas_diarias (reserva_id, suite_id, noite, valor, regra) VALUES (${ref}, ?, ?, ?, ?)`, codigo, u.suite.id, d.noite, d.valor, d.regra]);
      }
    }
    instr.push(...ocuparParaReserva(codigo, c.unidades.map((u) => u.suite.id), c.checkin, c.checkout, n.canal === "site" ? "site" : n.canal, n.status === "pendente" ? n.expiraEm! : null, agora));
    instr.push([`INSERT INTO reservas_hospedes (reserva_id, nome, documento, principal) VALUES (${ref}, ?, ?, 1)`, codigo, n.hospede.nome.trim(), doc]);
    if (c.cupom) {
      const desc = o.descontos.find((d) => d.origem === "cupom")?.valor ?? 0;
      if (desc > 0) instr.push([`INSERT INTO usos_cupons (codigo, reserva_id, hospede_id, valor, em) VALUES (?, ${ref}, (SELECT hospede_id FROM reservas WHERE codigo = ?), ?, ?)`, c.cupom.codigo, codigo, codigo, desc, agora]);
    }
    for (const s of o.servicos) {
      instr.push([
        `INSERT INTO reservas_servicos (reserva_id, servico_id, tipo, nome, quantidade, preco_unitario, total, registrado_por, criado_em) VALUES (${ref}, ?, 'servico', ?, ?, ?, ?, ?, ?)`,
        codigo, s.id, s.nome, s.quantidade, Math.round(s.total / Math.max(1, s.quantidade)), s.total, n.criadaPor, agora,
      ]);
    }
    try {
      await lote(db, instr);
      const r = await uma<{ id: number }>(db, "SELECT id FROM reservas WHERE codigo = ?", codigo);
      return { ok: true, codigo, id: r!.id };
    } catch (e) {
      if (eConflitoDeOcupacao(e)) return { ok: false, motivo: "indisponivel", mensagem: "As datas escolhidas acabaram de ser reservadas por outra pessoa. Escolha outras datas ou outra acomodação." };
      if (e instanceof Error && /reservas\.codigo/.test(e.message)) continue; // colisão de código (raríssima): tenta outro
      if (e instanceof Error && /reservas_externo|codigo_externo/.test(e.message)) return { ok: false, motivo: "invalido", mensagem: "Já existe uma reserva com este código externo neste canal." };
      throw e;
    }
  }
  return { ok: false, motivo: "invalido", mensagem: "Não foi possível gerar o código da reserva. Tente novamente." };
}

export type Reserva = {
  id: number;
  codigo: string;
  hospedeId: number;
  checkin: string;
  checkout: string;
  noites: number;
  adultos: number;
  criancas: number;
  statusReserva: "provisoria" | "pendente" | "confirmada" | "cancelada" | "expirada";
  statusPagamento: string;
  statusEstadia: "aguardando" | "hospedado" | "finalizada" | "nao_compareceu";
  tipo: string;
  canalId: string;
  codigoExterno: string | null;
  subtotal: number;
  descontos: number;
  taxas: number;
  servicos: number;
  total: number;
  valorAntecipado: number;
  valorPago: number;
  modeloPagamento: string;
  cupomCodigo: string | null;
  condicoes: Record<string, unknown>;
  precoNegociadoMotivo: string | null;
  observacoesCliente: string;
  observacoesInternas: string;
  expiraEm: string | null;
  criadaEm: string;
  confirmadaEm: string | null;
  canceladaEm: string | null;
  canceladaPor: string | null;
  motivoCancelamento: string | null;
  criadaPor: string | null;
  divergencia: string | null;
  hospede: { nome: string; email: string | null; telefone: string | null; whatsapp: string | null; documento: string | null; documentoTipo: string | null };
  unidades: { suiteId: number; numero: string; nome: string; adultos: number; criancas: number; valor: number; statusOperacional: string }[];
};

export function mapearReserva(r: Record<string, unknown>): Omit<Reserva, "unidades"> {
  return {
    id: Number(r.id), codigo: String(r.codigo), hospedeId: Number(r.hospede_id), checkin: String(r.checkin), checkout: String(r.checkout), noites: Number(r.noites),
    adultos: Number(r.adultos), criancas: Number(r.criancas), statusReserva: r.status_reserva as Reserva["statusReserva"], statusPagamento: String(r.status_pagamento),
    statusEstadia: r.status_estadia as Reserva["statusEstadia"], tipo: String(r.tipo), canalId: String(r.canal_id), codigoExterno: (r.codigo_externo as string) ?? null,
    subtotal: Number(r.subtotal), descontos: Number(r.descontos), taxas: Number(r.taxas), servicos: Number(r.servicos), total: Number(r.total),
    valorAntecipado: Number(r.valor_antecipado), valorPago: Number(r.valor_pago), modeloPagamento: String(r.modelo_pagamento), cupomCodigo: (r.cupom_codigo as string) ?? null,
    condicoes: JSON.parse(String(r.condicoes || "{}")), precoNegociadoMotivo: (r.preco_negociado_motivo as string) ?? null,
    observacoesCliente: String(r.observacoes_cliente ?? ""), observacoesInternas: String(r.observacoes_internas ?? ""), expiraEm: (r.expira_em as string) ?? null,
    criadaEm: String(r.criada_em), confirmadaEm: (r.confirmada_em as string) ?? null, canceladaEm: (r.cancelada_em as string) ?? null,
    canceladaPor: (r.cancelada_por as string) ?? null, motivoCancelamento: (r.motivo_cancelamento as string) ?? null, criadaPor: (r.criada_por as string) ?? null,
    divergencia: (r.divergencia as string) ?? null,
    hospede: {
      nome: String(r.h_nome ?? ""), email: (r.h_email as string) ?? null, telefone: (r.h_telefone as string) ?? null, whatsapp: (r.h_whatsapp as string) ?? null,
      documento: (r.h_documento as string) ?? null, documentoTipo: (r.h_documento_tipo as string) ?? null,
    },
  };
}

const SELECT_RESERVA = `SELECT r.*, h.nome AS h_nome, h.email AS h_email, h.telefone AS h_telefone, h.whatsapp AS h_whatsapp, h.documento AS h_documento, h.documento_tipo AS h_documento_tipo
  FROM reservas r JOIN hospedes h ON h.id = r.hospede_id`;

async function comUnidades(db: BD, base: Omit<Reserva, "unidades">[]): Promise<Reserva[]> {
  if (!base.length) return [];
  const ids = base.map((r) => r.id);
  const un = await todas<{ reserva_id: number; suite_id: number; numero: string; nome: string; adultos: number; criancas: number; valor: number; status_operacional: string }>(
    db,
    `SELECT u.reserva_id, u.suite_id, s.numero, s.nome, u.adultos, u.criancas, u.valor, s.status_operacional FROM reservas_unidades u JOIN suites s ON s.id = u.suite_id
     WHERE u.reserva_id IN (${ids.map(() => "?").join(",")}) ORDER BY s.ordem, s.numero`,
    ...ids,
  );
  return base.map((r) => ({
    ...r,
    unidades: un.filter((u) => u.reserva_id === r.id).map((u) => ({ suiteId: u.suite_id, numero: u.numero, nome: u.nome, adultos: u.adultos, criancas: u.criancas, valor: u.valor, statusOperacional: u.status_operacional })),
  }));
}

export async function buscarReserva(db: BD, chave: { codigo?: string; id?: number }) {
  const r = chave.codigo
    ? await uma(db, `${SELECT_RESERVA} WHERE r.codigo = ?`, chave.codigo.toUpperCase())
    : await uma(db, `${SELECT_RESERVA} WHERE r.id = ?`, chave.id ?? 0);
  if (!r) return undefined;
  return (await comUnidades(db, [mapearReserva(r)]))[0];
}

export async function listarReservas(db: BD, f: { busca?: string; status?: string; de?: string; ate?: string; canal?: string; suiteId?: number; estadia?: string; limite?: number } = {}) {
  const onde: string[] = [];
  const args: Valor[] = [];
  if (f.busca?.trim()) {
    const t = `%${f.busca.trim()}%`;
    onde.push("(r.codigo LIKE ? OR h.nome LIKE ? OR h.email LIKE ? OR h.telefone LIKE ? OR r.codigo_externo LIKE ?)");
    args.push(t, t, t, t, t);
  }
  if (f.status) {
    onde.push("r.status_reserva = ?");
    args.push(f.status);
  }
  if (f.estadia) {
    onde.push("r.status_estadia = ?");
    args.push(f.estadia);
  }
  if (f.canal) {
    onde.push("r.canal_id = ?");
    args.push(f.canal);
  }
  if (f.de) {
    onde.push("r.checkout > ?");
    args.push(f.de);
  }
  if (f.ate) {
    onde.push("r.checkin < ?");
    args.push(f.ate);
  }
  if (f.suiteId) {
    onde.push("EXISTS (SELECT 1 FROM reservas_unidades u WHERE u.reserva_id = r.id AND u.suite_id = ?)");
    args.push(f.suiteId);
  }
  const lim = Math.min(Math.max(f.limite ?? 200, 1), 2000);
  const rows = await todas(db, `${SELECT_RESERVA} ${onde.length ? "WHERE " + onde.join(" AND ") : ""} ORDER BY r.checkin DESC, r.id DESC LIMIT ${lim}`, ...args);
  return comUnidades(db, rows.map(mapearReserva));
}

export type ResultadoConfirmacao = "confirmada" | "ja_confirmada" | "sem_disponibilidade" | "cancelada" | "nao_encontrada";

// Confirma uma reserva. Sempre (re)ocupa as noites no mesmo lote atômico: se o bloqueio ainda
// valia, as próprias noites são regravadas sem prazo; se já tinha expirado e alguém ocupou
// qualquer noite, NADA muda e o resultado é "sem_disponibilidade" (nunca duas hospedagens).
export async function confirmarReserva(db: BD, id: number, agoraD?: Date): Promise<ResultadoConfirmacao> {
  const r = await buscarReserva(db, { id });
  if (!r) return "nao_encontrada";
  if (r.statusReserva === "confirmada") return "ja_confirmada";
  if (r.statusReserva === "cancelada") return "cancelada";
  const agora = agoraISO(agoraD);
  try {
    const res = await lote(db, [
      ...liberarVencidas(agora),
      ["DELETE FROM ocupacao_noites WHERE reserva_id = ?", id],
      ...ocuparParaReserva(r.codigo, r.unidades.map((u) => u.suiteId), r.checkin, r.checkout, r.canalId, null, agora),
      [
        `UPDATE reservas SET status_reserva = 'confirmada', confirmada_em = ?, expira_em = NULL, atualizada_em = ?
         WHERE id = ? AND status_reserva IN ('pendente','expirada','provisoria')`,
        agora, agora, id,
      ],
    ]);
    if ((res.at(-1)?.meta.changes ?? 0) === 0) return "cancelada"; // cancelada por outra requisição: nada foi ocupado
    return "confirmada";
  } catch (e) {
    if (eConflitoDeOcupacao(e)) return "sem_disponibilidade";
    throw e;
  }
}

export async function cancelarReserva(db: BD, id: number, por: string, motivo: string, agoraD?: Date) {
  const agora = agoraISO(agoraD);
  const res = await lote(db, [
    ["DELETE FROM ocupacao_noites WHERE reserva_id = ?", id],
    [
      `UPDATE reservas SET status_reserva = 'cancelada', cancelada_em = ?, cancelada_por = ?, motivo_cancelamento = ?, expira_em = NULL, atualizada_em = ?
       WHERE id = ? AND status_reserva <> 'cancelada'`,
      agora, por, motivo, agora, id,
    ],
  ]);
  return (res[1]?.meta.changes ?? 0) > 0;
}

export type Alteracao = {
  cotacao: Cotacao; // cotação nova (feita com ignorarReservaId)
  manterValor: boolean; // true = mantém o total contratado; false = aplica o total da nova cotação
  totalNegociado?: { total: number; motivo: string } | null;
  por: string;
  motivo: string;
  agora?: Date;
};

// Altera datas, troca de suíte ou estende a hospedagem — atomicamente. Em conflito, nada muda.
export async function alterarReserva(db: BD, id: number, a: Alteracao): Promise<{ ok: true } | { ok: false; mensagem: string }> {
  const r = await buscarReserva(db, { id });
  if (!r) return { ok: false, mensagem: "Reserva não encontrada." };
  if (r.statusReserva === "cancelada" || r.statusReserva === "expirada") return { ok: false, mensagem: "Reserva cancelada ou expirada não pode ser alterada." };
  if (r.statusEstadia === "finalizada") return { ok: false, mensagem: "Hospedagem já finalizada." };
  if (a.totalNegociado && !a.totalNegociado.motivo.trim()) return { ok: false, mensagem: "Informe a justificativa do novo valor." };
  const c = a.cotacao;
  const agora = agoraISO(a.agora);
  const total = r.tipo !== "normal" ? 0 : a.totalNegociado ? a.totalNegociado.total : a.manterValor ? r.total : c.orcamento.total;
  const condicoes = { ...r.condicoes, alteracoes: [...((r.condicoes.alteracoes as unknown[]) ?? []), { em: agora, por: a.por, motivo: a.motivo, de: { checkin: r.checkin, checkout: r.checkout, unidades: r.unidades.map((u) => u.suiteId), total: r.total }, para: { checkin: c.checkin, checkout: c.checkout, unidades: c.unidades.map((u) => u.suite.id), total } }] };
  const ref = "?";
  const instr: Instrucao[] = [
    ...liberarVencidas(agora),
    ["DELETE FROM ocupacao_noites WHERE reserva_id = ?", id],
    ...ocuparParaReserva(r.codigo, c.unidades.map((u) => u.suite.id), c.checkin, c.checkout, r.canalId, r.statusReserva === "pendente" ? r.expiraEm : null, agora),
    ["DELETE FROM reservas_diarias WHERE reserva_id = ?", id],
    ["DELETE FROM reservas_unidades WHERE reserva_id = ?", id],
  ];
  for (const u of c.unidades) {
    instr.push([`INSERT INTO reservas_unidades (reserva_id, suite_id, adultos, criancas, valor) VALUES (${ref}, ?, ?, ?, ?)`, id, u.suite.id, u.adultos, u.idadesCriancas.length, u.subtotal]);
    for (const d of u.diarias) instr.push([`INSERT INTO reservas_diarias (reserva_id, suite_id, noite, valor, regra) VALUES (${ref}, ?, ?, ?, ?)`, id, u.suite.id, d.noite, d.valor, d.regra]);
  }
  const pessoas = c.unidades.reduce((t, u) => ({ a: t.a + u.adultos, c: t.c + u.idadesCriancas.length }), { a: 0, c: 0 });
  instr.push([
    `UPDATE reservas SET checkin = ?, checkout = ?, noites = ?, adultos = ?, criancas = ?, idades_criancas = ?, subtotal = ?, total = ?,
       valor_antecipado = MIN(valor_antecipado, ?), condicoes = ?, preco_negociado_motivo = COALESCE(?, preco_negociado_motivo), atualizada_em = ?
     WHERE id = ?`,
    c.checkin, c.checkout, c.noites, pessoas.a, pessoas.c, JSON.stringify(c.unidades.flatMap((u) => u.idadesCriancas)),
    c.orcamento.subtotal, total, total, JSON.stringify(condicoes), a.totalNegociado?.motivo ?? null, agora, id,
  ]);
  try {
    await lote(db, instr);
    await recalcularPagamento(db, id);
    return { ok: true };
  } catch (e) {
    if (eConflitoDeOcupacao(e)) return { ok: false, mensagem: "O novo período ou acomodação não está livre. Nada foi alterado." };
    throw e;
  }
}

// Recalcula valor_pago e status_pagamento a partir dos pagamentos (fonte da verdade).
export async function recalcularPagamento(db: BD, id: number) {
  const r = await uma<{ total: number; tipo: string; divergencia: string | null }>(db, "SELECT total, tipo, divergencia FROM reservas WHERE id = ?", id);
  if (!r) return;
  const s = await uma<{ recebido: number; estornado: number }>(
    db,
    `SELECT COALESCE(SUM(valor_recebido), 0) AS recebido, COALESCE(SUM(valor_estornado), 0) AS estornado FROM pagamentos
     WHERE reserva_id = ? AND status IN ('aprovado','estornado','estornado_parcial','contestado')`,
    id,
  );
  const recebido = s?.recebido ?? 0;
  const estornado = s?.estornado ?? 0;
  const liquido = recebido - estornado;
  let status: string;
  if (r.tipo !== "normal" && recebido === 0) status = "nao_aplicavel";
  else if (recebido > 0 && liquido <= 0) status = "estornado";
  else if (liquido <= 0) status = r.total === 0 ? "nao_aplicavel" : "nao_pago";
  else if (liquido < r.total) status = estornado > 0 ? "estornado_parcial" : "parcial";
  else status = "pago";
  if (r.divergencia && status !== "estornado") status = "divergente";
  await lote(db, [["UPDATE reservas SET valor_pago = ?, status_pagamento = ?, atualizada_em = ? WHERE id = ?", liquido, status, agoraISO(), id]]);
  return { liquido, status };
}

export async function marcarDivergencia(db: BD, id: number, texto: string | null) {
  await lote(db, [["UPDATE reservas SET divergencia = ?, atualizada_em = ? WHERE id = ?", texto, agoraISO(), id]]);
  await recalcularPagamento(db, id);
}

// ---------------------------------------------------------------- Recepção

export type ResultadoOperacao = { ok: true; avisos: string[] } | { ok: false; mensagem: string };

export async function realizarCheckin(db: BD, id: number, d: { usuario: string; documentoConferido: boolean; hospedesConfirmados: number; observacoes: string; ignorarStatusSuite?: boolean; agora?: Date }): Promise<ResultadoOperacao> {
  const r = await buscarReserva(db, { id });
  if (!r) return { ok: false, mensagem: "Reserva não encontrada." };
  if (r.statusReserva !== "confirmada") return { ok: false, mensagem: "Somente reservas confirmadas podem fazer check-in. Confirme a reserva (ou registre o pagamento) antes." };
  if (r.statusEstadia !== "aguardando") return { ok: false, mensagem: "Esta reserva já fez check-in ou foi encerrada." };
  const cfg = await lerConfigReservas(db);
  const hoje = hojeNoFuso(cfg.fuso, d.agora);
  if (hoje < r.checkin) return { ok: false, mensagem: `O check-in está previsto para ${r.checkin}. Para antecipar, altere o período da reserva.` };
  if (hoje >= r.checkout) return { ok: false, mensagem: "O período da reserva já terminou." };
  const naoProntas = r.unidades.filter((u) => !["pronta", "limpa"].includes(u.statusOperacional));
  const bloqueantes = r.unidades.filter((u) => ["manutencao", "interditada"].includes(u.statusOperacional));
  if (bloqueantes.length) return { ok: false, mensagem: `Suíte ${bloqueantes.map((u) => u.numero).join(", ")} em manutenção/interditada. Troque a unidade antes do check-in.` };
  if (naoProntas.length && !d.ignorarStatusSuite) return { ok: false, mensagem: `Suíte ${naoProntas.map((u) => u.numero).join(", ")} ainda não está pronta (limpeza/inspeção). Confirme para prosseguir mesmo assim.` };
  const agora = agoraISO(d.agora);
  await lote(db, [
    ["INSERT INTO checkins (reserva_id, em, usuario, documento_conferido, hospedes_confirmados, observacoes) VALUES (?, ?, ?, ?, ?, ?)", id, agora, d.usuario, d.documentoConferido ? 1 : 0, d.hospedesConfirmados, d.observacoes],
    ["UPDATE reservas SET status_estadia = 'hospedado', atualizada_em = ? WHERE id = ? AND status_estadia = 'aguardando'", agora, id],
  ]);
  const avisos: string[] = [];
  if (r.valorPago < r.total) avisos.push(`Saldo pendente: hóspede deve ${r.total - r.valorPago} centavos.`);
  if (naoProntas.length) avisos.push("Check-in feito com suíte ainda não marcada como pronta.");
  return { ok: true, avisos };
}

export async function realizarCheckout(db: BD, id: number, d: { usuario: string; pendencias: string; observacoes: string; criarLimpeza: boolean; agora?: Date }): Promise<ResultadoOperacao> {
  const r = await buscarReserva(db, { id });
  if (!r) return { ok: false, mensagem: "Reserva não encontrada." };
  if (r.statusEstadia !== "hospedado") return { ok: false, mensagem: "O check-out só pode ser feito para hóspedes em estadia." };
  const agora = agoraISO(d.agora);
  const cfg = await lerConfigReservas(db);
  const hoje = hojeNoFuso(cfg.fuso, d.agora);
  const instr: Instrucao[] = [
    ["INSERT INTO checkouts (reserva_id, em, usuario, pendencias, observacoes) VALUES (?, ?, ?, ?, ?)", id, agora, d.usuario, d.pendencias, d.observacoes],
    ["UPDATE reservas SET status_estadia = 'finalizada', atualizada_em = ? WHERE id = ?", agora, id],
  ];
  // Saída antecipada: libera as noites futuras (a partir de hoje) para nova venda.
  if (hoje < r.checkout) instr.push(["DELETE FROM ocupacao_noites WHERE reserva_id = ? AND noite >= ?", id, hoje]);
  for (const u of r.unidades) {
    instr.push(["UPDATE suites SET status_operacional = 'aguardando_limpeza', atualizado_em = ? WHERE id = ? AND status_operacional NOT IN ('manutencao','interditada')", agora, u.suiteId]);
    if (d.criarLimpeza) {
      instr.push([
        "INSERT OR IGNORE INTO tarefas_limpeza (suite_id, reserva_id, tipo, status, prioridade, prazo, criado_em) VALUES (?, ?, 'limpeza', 'pendente', 'normal', ?, ?)",
        u.suiteId, id, hoje, agora,
      ]);
    }
  }
  await lote(db, instr);
  const avisos: string[] = [];
  if (r.valorPago < r.total) avisos.push("Atenção: hospedagem encerrada com saldo pendente.");
  return { ok: true, avisos };
}

export async function marcarNoShow(db: BD, id: number, por: string, liberarNoites: boolean, agoraD?: Date): Promise<ResultadoOperacao> {
  const r = await buscarReserva(db, { id });
  if (!r) return { ok: false, mensagem: "Reserva não encontrada." };
  if (r.statusEstadia !== "aguardando" || r.statusReserva !== "confirmada") return { ok: false, mensagem: "Somente reservas confirmadas sem check-in podem ser marcadas como não comparecimento." };
  const cfg = await lerConfigReservas(db);
  const hoje = hojeNoFuso(cfg.fuso, agoraD);
  if (hoje < r.checkin) return { ok: false, mensagem: "A data de entrada ainda não chegou." };
  const agora = agoraISO(agoraD);
  await lote(db, [
    ["UPDATE reservas SET status_estadia = 'nao_compareceu', observacoes_internas = observacoes_internas || ?, atualizada_em = ? WHERE id = ?", `\n[${agora}] Não comparecimento registrado por ${por}.`, agora, id],
    ...(liberarNoites ? [["DELETE FROM ocupacao_noites WHERE reserva_id = ? AND noite >= ?", id, hoje] as Instrucao] : []),
  ]);
  return { ok: true, avisos: [] };
}

export const noitesRestantes = (r: Pick<Reserva, "checkin" | "checkout">, hoje: string) => Math.max(0, diferencaDias(hoje > r.checkin ? hoje : r.checkin, r.checkout));
