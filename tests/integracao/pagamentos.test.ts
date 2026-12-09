// Pagamentos: integral, sinal, duplicados, fora de ordem, tardio sem disponibilidade, divergências,
// estornos (parcial, integral, simultâneos), chargeback e falha entre criação e gravação do id.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { bancoDeTeste, semearSuites } from "../apoio/d1.ts";
import { hojeNoFuso, somarDias } from "../../src/lib/hospedagem/datas.ts";
import type { DetalheCobranca } from "../../src/lib/pagamento-tipos.ts";
import { cotar } from "../../src/lib/motor/cotacao.ts";
import { aplicarDetalhe, criarPagamentoPendente, registrarCobranca, registrarPagamentoManual, solicitarEstorno, pagamentosDaReserva } from "../../src/lib/motor/pagamentos.ts";
import { buscarReserva, criarReserva } from "../../src/lib/motor/reservas.ts";

let db: D1Database;
let fechar: () => Promise<void>;
let S: number[];
const d = (n: number) => somarDias(hojeNoFuso(), n);
const CONTA = "999";
const estornosFeitos: { id: string; valor: number; chave: string }[] = [];
const estornar = async (id: string, valor: number, chave: string) => {
  await new Promise((r) => setTimeout(r, 20));
  estornosFeitos.push({ id, valor, chave });
};

before(async () => {
  ({ db, fechar } = await bancoDeTeste());
  S = await semearSuites(db, 2, 50000);
});
after(() => fechar());

async function novaPendente(suiteId: number, ci: string, co: string, expiraEm = new Date(Date.now() + 30 * 60_000).toISOString()) {
  const c = await cotar(db, { checkin: ci, checkout: co, unidades: [{ suiteId, adultos: 2, idadesCriancas: [] }], contexto: "site" });
  assert.ok(c.ok, c.ok ? "" : c.erro.mensagem);
  const r = await criarReserva(db, { cotacao: c.cotacao, hospede: { nome: "Ana", email: "ana@example.com" }, canal: "site", status: "pendente", expiraEm, criadaPor: "site" });
  assert.ok(r.ok);
  return (await buscarReserva(db, { id: (r as { id: number }).id }))!;
}

const det = (x: Partial<DetalheCobranca>): DetalheCobranca => ({ id: "1", status: "approved", referencia: null, pago: true, valor: 0, moeda: "BRL", contaId: CONTA, devolvidaTotal: false, contestacao: false, estornos: [], taxa: 199, parcelas: 1, recusado: false, ...x });

test("pagamento integral aprovado confirma; aviso duplicado e fora de ordem não regridem", async () => {
  const r = await novaPendente(S[0], d(10), d(12));
  assert.equal(r.total, 100000);
  const p = await criarPagamentoPendente(db, { reservaId: r.id, codigo: r.codigo, provedor: "mercadopago", metodo: "pix", finalidade: "antecipado", valor: r.valorAntecipado, parcelas: 1, expiraEm: r.expiraEm!, por: "site" });
  assert.match(p.referencia, /^PEPE-[A-Z0-9]{10}-1$/);
  await registrarCobranca(db, p.id, { provedorId: "111", pix: "000201…" });
  // aviso "pending" chega
  await aplicarDetalhe(db, det({ id: "111", referencia: p.referencia, status: "pending", pago: false, valor: p.valor }), { contaEsperada: CONTA, estornar });
  assert.equal((await buscarReserva(db, { id: r.id }))!.statusReserva, "pendente");
  // aprovado
  const a1 = await aplicarDetalhe(db, det({ id: "111", referencia: p.referencia, valor: p.valor }), { contaEsperada: CONTA, estornar });
  assert.ok(a1.efeitos.some((e) => e.tipo === "confirmada"));
  // duplicado
  const a2 = await aplicarDetalhe(db, det({ id: "111", referencia: p.referencia, valor: p.valor }), { contaEsperada: CONTA, estornar });
  assert.ok(!a2.efeitos.some((e) => e.tipo === "confirmada" || e.tipo === "pagamento_recebido"));
  // "pending" atrasado (fora de ordem): o estado aplicado é o consultado na API, mas mesmo um detalhe antigo não desfaz pagamento
  await aplicarDetalhe(db, det({ id: "111", referencia: p.referencia, status: "pending", pago: false, valor: p.valor }), { contaEsperada: CONTA, estornar });
  const rr = await buscarReserva(db, { id: r.id });
  assert.equal(rr!.statusReserva, "confirmada");
  assert.equal(rr!.statusPagamento, "pago");
  assert.equal(rr!.valorPago, 100000);
});

test("sinal de 30%: confirma com o sinal e fica com saldo; saldo pago manualmente quita", async () => {
  await db.prepare("UPDATE config SET valor = json_set(valor, '$.modeloPagamento', 'sinal', '$.sinalBps', 3000) WHERE chave = 'reservas'").run();
  const r = await novaPendente(S[1], d(20), d(22));
  assert.equal(r.valorAntecipado, 30000);
  const p = await criarPagamentoPendente(db, { reservaId: r.id, codigo: r.codigo, provedor: "mercadopago", metodo: "pix", finalidade: "antecipado", valor: 30000, parcelas: 1, expiraEm: r.expiraEm!, por: "site" });
  await aplicarDetalhe(db, det({ id: "222", referencia: p.referencia, valor: 30000 }), { contaEsperada: CONTA, estornar });
  let rr = await buscarReserva(db, { id: r.id });
  assert.equal(rr!.statusReserva, "confirmada");
  assert.equal(rr!.statusPagamento, "parcial");
  await registrarPagamentoManual(db, { reservaId: r.id, codigo: r.codigo, metodo: "maquininha", valor: 70000, observacao: "check-in", por: "recepção" });
  rr = await buscarReserva(db, { id: r.id });
  assert.equal(rr!.statusPagamento, "pago");
  assert.equal((await pagamentosDaReserva(db, r.id)).length, 2, "histórico com múltiplos pagamentos");
  await db.prepare("UPDATE config SET valor = json_set(valor, '$.modeloPagamento', 'integral') WHERE chave = 'reservas'").run();
});

test("valor, moeda ou conta divergentes NÃO confirmam e geram alerta", async () => {
  const r = await novaPendente(S[0], d(30), d(31));
  const p = await criarPagamentoPendente(db, { reservaId: r.id, codigo: r.codigo, provedor: "mercadopago", metodo: "pix", finalidade: "antecipado", valor: r.valorAntecipado, parcelas: 1, expiraEm: r.expiraEm!, por: "site" });
  const a = await aplicarDetalhe(db, det({ id: "333", referencia: p.referencia, valor: 1 }), { contaEsperada: CONTA, estornar });
  assert.ok(a.efeitos.some((e) => e.tipo === "divergencia"));
  const b = await aplicarDetalhe(db, det({ id: "333", referencia: p.referencia, valor: p.valor, contaId: "outra" }), { contaEsperada: CONTA, estornar });
  assert.ok(b.efeitos.some((e) => e.tipo === "divergencia"));
  const rr = await buscarReserva(db, { id: r.id });
  assert.equal(rr!.statusReserva, "pendente");
  assert.equal(rr!.statusPagamento, "divergente");
  const desconhecido = await aplicarDetalhe(db, det({ id: "x", referencia: "OUTRO-PROJETO-1", valor: 10 }), { contaEsperada: CONTA, estornar });
  assert.equal(desconhecido.pagamento, null);
});

test("pagamento tardio sem disponibilidade: não confirma, registra divergência e inicia estorno", async () => {
  const passado = new Date(Date.now() - 1000).toISOString();
  const r = await novaPendente(S[1], d(40), d(42), new Date(Date.now() + 60_000).toISOString());
  const p = await criarPagamentoPendente(db, { reservaId: r.id, codigo: r.codigo, provedor: "mercadopago", metodo: "pix", finalidade: "antecipado", valor: r.valorAntecipado, parcelas: 1, expiraEm: r.expiraEm!, por: "site" });
  await registrarCobranca(db, p.id, { provedorId: "444" });
  await db.prepare("UPDATE reservas SET expira_em = ? WHERE id = ?").bind(passado, r.id).run();
  await db.prepare("UPDATE ocupacao_noites SET expira_em = ? WHERE reserva_id = ?").bind(passado, r.id).run();
  const outra = await novaPendente(S[1], d(40), d(42)); // outra pessoa pega as noites
  assert.ok(outra);
  const antes = estornosFeitos.length;
  const a = await aplicarDetalhe(db, det({ id: "444", referencia: p.referencia, valor: p.valor }), { contaEsperada: CONTA, estornar });
  assert.ok(a.efeitos.some((e) => e.tipo === "sem_disponibilidade"));
  const rr = await buscarReserva(db, { id: r.id });
  assert.equal(rr!.statusReserva, "expirada");
  assert.match(rr!.divergencia ?? "", /sem disponibilidade/);
  assert.equal(estornosFeitos.length, antes + 1, "estorno integral solicitado ao provedor");
  assert.equal(estornosFeitos.at(-1)!.valor, p.valor);
  const n = await db.prepare("SELECT COUNT(*) AS n FROM ocupacao_noites WHERE suite_id = ? AND noite = ?").bind(S[1], d(40)).first<{ n: number }>();
  assert.equal(n!.n, 1, "nenhuma ocupação dupla");
  // conclusão do estorno pelo provedor
  const c = await aplicarDetalhe(db, det({ id: "444", referencia: p.referencia, valor: p.valor, devolvidaTotal: true, status: "refunded", estornos: [{ valor: p.valor, concluido: true }] }), { contaEsperada: CONTA, estornar });
  assert.ok(c.efeitos.some((e) => e.tipo === "estorno_concluido"));
  assert.equal((await buscarReserva(db, { id: r.id }))!.statusPagamento, "estornado");
});

test("estornos simultâneos idênticos: apenas um é solicitado; parcial e excedente", async () => {
  const r = await novaPendente(S[0], d(50), d(52));
  const p = await criarPagamentoPendente(db, { reservaId: r.id, codigo: r.codigo, provedor: "mercadopago", metodo: "pix", finalidade: "antecipado", valor: r.valorAntecipado, parcelas: 1, expiraEm: r.expiraEm!, por: "site" });
  await aplicarDetalhe(db, det({ id: "555", referencia: p.referencia, valor: p.valor }), { contaEsperada: CONTA, estornar });
  const antes = estornosFeitos.length;
  const rs = await Promise.all(Array.from({ length: 5 }, () => solicitarEstorno(db, { pagamentoId: p.id, valor: 20000, motivo: "ajuste", por: "fin", estornar })));
  assert.equal(rs.filter((x) => x.ok).length, 1, JSON.stringify(rs));
  assert.equal(estornosFeitos.length, antes + 1);
  const excesso = await solicitarEstorno(db, { pagamentoId: p.id, valor: p.valor, motivo: "x", por: "fin", estornar });
  assert.equal(excesso.ok, false, "não estorna além do saldo");
  assert.ok((await solicitarEstorno(db, { pagamentoId: p.id, valor: p.valor - 20000, motivo: "resto", por: "fin", estornar })).ok);
});

test("estorno de pagamento manual e chargeback", async () => {
  const r = await novaPendente(S[1], d(60), d(61));
  await registrarPagamentoManual(db, { reservaId: r.id, codigo: r.codigo, metodo: "dinheiro", valor: r.total, observacao: "", por: "recepção" });
  assert.equal((await buscarReserva(db, { id: r.id }))!.statusReserva, "confirmada");
  const [pm] = await pagamentosDaReserva(db, r.id);
  assert.ok((await solicitarEstorno(db, { pagamentoId: pm.id, valor: 10000, motivo: "desconto", por: "fin", estornar: null })).ok);
  assert.equal((await buscarReserva(db, { id: r.id }))!.statusPagamento, "estornado_parcial");

  const r2 = await novaPendente(S[0], d(70), d(71));
  const p = await criarPagamentoPendente(db, { reservaId: r2.id, codigo: r2.codigo, provedor: "mercadopago", metodo: "cartao", finalidade: "antecipado", valor: r2.valorAntecipado, parcelas: 3, expiraEm: r2.expiraEm!, por: "site" });
  await aplicarDetalhe(db, det({ id: "666", referencia: p.referencia, valor: p.valor, parcelas: 3 }), { contaEsperada: CONTA, estornar });
  const cb = await aplicarDetalhe(db, det({ id: "666", referencia: p.referencia, valor: p.valor, status: "charged_back", contestacao: true }), { contaEsperada: CONTA, estornar });
  assert.ok(cb.efeitos.some((e) => e.tipo === "contestacao"));
  const rr = await buscarReserva(db, { id: r2.id });
  assert.equal(rr!.statusReserva, "confirmada", "reserva não é cancelada sozinha; financeiro decide");
  assert.equal(rr!.statusPagamento, "divergente");
});

test("falha entre criar a cobrança e gravar o id: a referência permite recuperar pelo aviso/conciliação", async () => {
  const r = await novaPendente(S[1], d(80), d(81));
  const p = await criarPagamentoPendente(db, { reservaId: r.id, codigo: r.codigo, provedor: "mercadopago", metodo: "pix", finalidade: "antecipado", valor: r.valorAntecipado, parcelas: 1, expiraEm: r.expiraEm!, por: "site" });
  // (cobrança criada no provedor, mas o Worker caiu antes de registrarCobranca)
  const a = await aplicarDetalhe(db, det({ id: "777", referencia: p.referencia, valor: p.valor }), { contaEsperada: CONTA, estornar });
  assert.ok(a.efeitos.some((e) => e.tipo === "confirmada"));
  const [pg] = await pagamentosDaReserva(db, r.id);
  assert.equal(pg.provedor_id, "777");
});
