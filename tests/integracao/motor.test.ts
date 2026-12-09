// Motor de reservas contra um D1 real (Miniflare): concorrência, sobreposições, expiração,
// pagamento tardio, bloqueios, alterações e cancelamento.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { bancoDeTeste, semearSuites } from "../apoio/d1.ts";
import { hojeNoFuso, somarDias } from "../../src/lib/hospedagem/datas.ts";
import { cotar, type PedidoCotacao } from "../../src/lib/motor/cotacao.ts";
import { alterarReserva, buscarReserva, cancelarReserva, confirmarReserva, criarReserva, realizarCheckin, realizarCheckout } from "../../src/lib/motor/reservas.ts";
import { criarBloqueio, removerBloqueio } from "../../src/lib/motor/bloqueios.ts";
import { suitesLivres } from "../../src/lib/motor/inventario.ts";

let db: D1Database;
let fechar: () => Promise<void>;
let S: number[];
const hoje = hojeNoFuso();
const d = (n: number) => somarDias(hoje, n);

before(async () => {
  ({ db, fechar } = await bancoDeTeste());
  S = await semearSuites(db, 3);
});
after(() => fechar());

async function reservar(suiteId: number, checkin: string, checkout: string, opt: { status?: "pendente" | "confirmada"; expiraEm?: string; email?: string; canal?: string; ignorar?: number } = {}) {
  const p: PedidoCotacao = { checkin, checkout, unidades: [{ suiteId, adultos: 2, idadesCriancas: [] }], contexto: "painel" };
  const c = await cotar(db, p);
  if (!c.ok) return { ok: false as const, mensagem: c.erro.mensagem, cotacao: false };
  return criarReserva(db, {
    cotacao: c.cotacao, hospede: { nome: "Hóspede Teste", email: opt.email ?? "h@example.com" }, canal: opt.canal ?? "painel",
    status: opt.status ?? "confirmada", expiraEm: opt.expiraEm ?? null, criadaPor: "teste",
  });
}

async function ocupacoes(suiteId: number) {
  return (await db.prepare("SELECT noite FROM ocupacao_noites WHERE suite_id = ? ORDER BY noite").bind(suiteId).all<{ noite: string }>()).results.map((r) => r.noite);
}

test("CONCORRÊNCIA: 20 clientes tentam a última suíte no mesmo período ao mesmo tempo → apenas 1 reserva", async () => {
  const [ci, co] = [d(30), d(33)];
  // Todos cotam antes (todos "veem" a suíte livre), depois gravam juntos.
  const cotacoes = await Promise.all(Array.from({ length: 20 }, () => cotar(db, { checkin: ci, checkout: co, unidades: [{ suiteId: S[0], adultos: 2, idadesCriancas: [] }], contexto: "site" })));
  assert.ok(cotacoes.every((c) => c.ok), "todas as cotações viram a suíte livre");
  const resultados = await Promise.all(
    cotacoes.map((c, i) => criarReserva(db, { cotacao: (c as { ok: true; cotacao: never }).cotacao, hospede: { nome: `Cliente ${i}`, email: `c${i}@example.com` }, canal: "site", status: "pendente", expiraEm: new Date(Date.now() + 30 * 60_000).toISOString(), criadaPor: "site" })),
  );
  assert.equal(resultados.filter((r) => r.ok).length, 1, JSON.stringify(resultados.map((r) => r.ok)));
  assert.equal(resultados.filter((r) => !r.ok && r.motivo === "indisponivel").length, 19);
  assert.deepEqual(await ocupacoes(S[0]), [ci, d(31), d(32)]);
  const n = await db.prepare("SELECT COUNT(*) AS n FROM reservas WHERE checkin = ?").bind(ci).first<{ n: number }>();
  assert.equal(n!.n, 1, "nenhuma reserva parcial/órfã gravada");
});

test("consecutivas (sem sobreposição) são aceitas; parciais, totais e envolventes são recusadas", async () => {
  const s = S[1];
  assert.ok((await reservar(s, d(10), d(13))).ok);
  assert.ok((await reservar(s, d(13), d(15))).ok, "check-out de uma = check-in da outra");
  assert.ok((await reservar(s, d(8), d(10))).ok, "termina no dia do check-in da outra");
  assert.equal((await reservar(s, d(12), d(14))).ok, false, "parcialmente sobreposta");
  assert.equal((await reservar(s, d(10), d(13))).ok, false, "totalmente sobreposta");
  assert.equal((await reservar(s, d(7), d(16))).ok, false, "envolve outras reservas");
  assert.equal((await reservar(s, d(11), d(12))).ok, false, "contida em outra");
  assert.deepEqual(await ocupacoes(s), [d(8), d(9), d(10), d(11), d(12), d(13), d(14)]);
});

test("reserva de múltiplas suítes é tudo-ou-nada", async () => {
  const [ci, co] = [d(50), d(52)];
  assert.ok((await reservar(S[2], d(51), d(53))).ok); // ocupa a 3ª suíte numa das noites
  const c = await cotar(db, { checkin: ci, checkout: co, unidades: [{ suiteId: S[0], adultos: 2, idadesCriancas: [] }, { suiteId: S[1], adultos: 2, idadesCriancas: [] }, { suiteId: S[2], adultos: 1, idadesCriancas: [] }], contexto: "painel" });
  assert.equal(c.ok, false, "cotação já detecta");
  // Mesmo forçando (cotação de antes do conflito), o lote atômico desfaz tudo.
  const c2 = await cotar(db, { checkin: d(60), checkout: d(62), unidades: [{ suiteId: S[0], adultos: 2, idadesCriancas: [] }, { suiteId: S[1], adultos: 2, idadesCriancas: [] }], contexto: "painel" });
  assert.ok(c2.ok);
  assert.ok((await reservar(S[1], d(61), d(62))).ok); // alguém pega 1 noite de uma das suítes
  const r = await criarReserva(db, { cotacao: c2.cotacao, hospede: { nome: "Grupo" }, canal: "painel", status: "confirmada", criadaPor: "teste" });
  assert.equal(r.ok, false);
  assert.deepEqual(await ocupacoes(S[0]).then((x) => x.filter((n) => n >= d(60) && n < d(62))), [], "nenhuma noite da 1ª suíte ficou presa");
});

test("bloqueio temporário expira sem depender do cron e libera para outro cliente", async () => {
  const [ci, co] = [d(70), d(72)];
  const passado = new Date(Date.now() - 1000).toISOString();
  const a = await reservar(S[0], ci, co, { status: "pendente", expiraEm: new Date(Date.now() + 60_000).toISOString() });
  assert.ok(a.ok);
  assert.equal((await reservar(S[0], ci, co)).ok, false, "bloqueio ativo impede");
  // Simula o vencimento do prazo
  await db.prepare("UPDATE reservas SET expira_em = ? WHERE codigo = ?").bind(passado, (a as { codigo: string }).codigo).run();
  await db.prepare("UPDATE ocupacao_noites SET expira_em = ? WHERE reserva_id = ?").bind(passado, (a as { id: number }).id).run();
  assert.deepEqual(await suitesLivres(db, [S[0]], ci, co), [S[0]], "consulta ignora bloqueio vencido");
  const b = await reservar(S[0], ci, co);
  assert.ok(b.ok, "nova reserva adquire as noites liberadas no mesmo lote");
  const ra = await buscarReserva(db, { id: (a as { id: number }).id });
  assert.equal(ra!.statusReserva, "expirada");

  // PAGAMENTO TARDIO da reserva expirada, com a suíte já vendida: não confirma (sem overbooking).
  assert.equal(await confirmarReserva(db, ra!.id), "sem_disponibilidade");
  assert.equal((await buscarReserva(db, { id: ra!.id }))!.statusReserva, "expirada");
  assert.deepEqual((await ocupacoes(S[0])).filter((n) => n >= ci && n < co).length, 2);
});

test("pagamento tardio com a suíte ainda livre: readquire as noites e confirma", async () => {
  const [ci, co] = [d(80), d(83)];
  const passado = new Date(Date.now() - 1000).toISOString();
  const a = await reservar(S[1], ci, co, { status: "pendente", expiraEm: passado });
  assert.ok(a.ok);
  assert.deepEqual(await suitesLivres(db, [S[1]], ci, co), [S[1]]);
  assert.equal(await confirmarReserva(db, (a as { id: number }).id), "confirmada");
  const r = await buscarReserva(db, { id: (a as { id: number }).id });
  assert.equal(r!.statusReserva, "confirmada");
  const exp = await db.prepare("SELECT COUNT(*) AS n FROM ocupacao_noites WHERE reserva_id = ? AND expira_em IS NULL").bind(r!.id).first<{ n: number }>();
  assert.equal(exp!.n, 3, "noites agora definitivas");
  assert.equal(await confirmarReserva(db, r!.id), "ja_confirmada", "idempotente");
});

test("confirmação concorrente com cancelamento não deixa noites órfãs", async () => {
  const [ci, co] = [d(90), d(92)];
  const a = await reservar(S[2], ci, co, { status: "pendente", expiraEm: new Date(Date.now() + 60_000).toISOString() });
  assert.ok(a.ok);
  const id = (a as { id: number }).id;
  const [conf, canc] = await Promise.all([confirmarReserva(db, id), cancelarReserva(db, id, "teste", "corrida")]);
  const r = await buscarReserva(db, { id });
  const noites = (await ocupacoes(S[2])).filter((n) => n >= ci && n < co);
  if (r!.statusReserva === "cancelada") assert.deepEqual(noites, [], `cancelada sem noites (conf=${conf}, canc=${canc})`);
  else assert.equal(noites.length, 2);
});

test("bloqueio administrativo: conflita com reserva, nunca ignora disponibilidade; manutenção libera ao remover", async () => {
  const s = S[0];
  assert.ok((await reservar(s, d(100), d(102))).ok);
  const b1 = await criarBloqueio(db, { suiteId: s, inicio: d(101), fim: d(104), tipo: "manutencao", motivo: "Pintura", por: "teste" });
  assert.equal(b1.ok, false);
  assert.ok(!b1.ok && b1.conflitos.some((c) => c.tipo === "reserva"));
  const b2 = await criarBloqueio(db, { suiteId: s, inicio: d(102), fim: d(104), tipo: "manutencao", motivo: "Pintura", por: "teste" });
  assert.ok(b2.ok);
  assert.equal((await reservar(s, d(103), d(105))).ok, false, "reserva não passa por cima do bloqueio");
  assert.ok(await removerBloqueio(db, (b2 as { id: number }).id));
  assert.ok((await reservar(s, d(103), d(105))).ok);
});

test("alteração de datas, troca de suíte e extensão são atômicas", async () => {
  const a = await reservar(S[0], d(120), d(122));
  assert.ok(a.ok);
  const id = (a as { id: number }).id;
  // extensão +1 noite
  let c = await cotar(db, { checkin: d(120), checkout: d(123), unidades: [{ suiteId: S[0], adultos: 2, idadesCriancas: [] }], contexto: "painel", ignorarReservaId: id });
  assert.ok(c.ok);
  assert.deepEqual(await alterarReserva(db, id, { cotacao: c.cotacao, manterValor: false, por: "teste", motivo: "extensão" }), { ok: true });
  assert.equal((await buscarReserva(db, { id }))!.noites, 3);
  // troca para suíte ocupada → falha e nada muda
  assert.ok((await reservar(S[1], d(121), d(122))).ok);
  c = await cotar(db, { checkin: d(120), checkout: d(123), unidades: [{ suiteId: S[1], adultos: 2, idadesCriancas: [] }], contexto: "painel", ignorarReservaId: id });
  assert.equal(c.ok, false);
  // força com cotação antiga válida para a suíte 3 e ocupa antes
  c = await cotar(db, { checkin: d(120), checkout: d(123), unidades: [{ suiteId: S[2], adultos: 2, idadesCriancas: [] }], contexto: "painel", ignorarReservaId: id });
  assert.ok(c.ok);
  assert.ok((await reservar(S[2], d(122), d(123))).ok);
  const falha = await alterarReserva(db, id, { cotacao: c.cotacao, manterValor: true, por: "teste", motivo: "troca" });
  assert.equal(falha.ok, false);
  assert.deepEqual((await ocupacoes(S[0])).filter((n) => n >= d(120) && n < d(123)), [d(120), d(121), d(122)], "noites originais preservadas");
});

test("check-in exige reserva confirmada e data; check-out manda suíte para limpeza", async () => {
  const a = await reservar(S[1], hoje, d(2));
  assert.ok(a.ok, JSON.stringify(a));
  const id = (a as { id: number }).id;
  const ci = await realizarCheckin(db, id, { usuario: "recepção", documentoConferido: true, hospedesConfirmados: 2, observacoes: "" });
  assert.ok(ci.ok, JSON.stringify(ci));
  assert.equal((await realizarCheckin(db, id, { usuario: "x", documentoConferido: true, hospedesConfirmados: 2, observacoes: "" })).ok, false);
  const co = await realizarCheckout(db, id, { usuario: "recepção", pendencias: "", observacoes: "", criarLimpeza: true });
  assert.ok(co.ok);
  const s = await db.prepare("SELECT status_operacional FROM suites WHERE id = ?").bind(S[1]).first<{ status_operacional: string }>();
  assert.equal(s!.status_operacional, "aguardando_limpeza");
  const t = await db.prepare("SELECT COUNT(*) AS n FROM tarefas_limpeza WHERE reserva_id = ?").bind(id).first<{ n: number }>();
  assert.equal(t!.n, 1);
  // saída antecipada liberou a noite futura
  assert.deepEqual((await ocupacoes(S[1])).filter((n) => n >= hoje && n < d(2)), []);
  // próximo check-in na mesma suíte é bloqueado até a limpeza (exige confirmação explícita)
  const b = await reservar(S[1], hoje, d(1));
  assert.ok(b.ok);
  const ci2 = await realizarCheckin(db, (b as { id: number }).id, { usuario: "recepção", documentoConferido: true, hospedesConfirmados: 2, observacoes: "" });
  assert.equal(ci2.ok, false);
});

