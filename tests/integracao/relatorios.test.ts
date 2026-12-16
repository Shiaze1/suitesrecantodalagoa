import assert from "node:assert/strict";
import { test } from "node:test";
import { bancoDeTeste, semearSuites } from "../apoio/d1.ts";
import { criarBloqueio } from "../../src/lib/motor/bloqueios.ts";
import { cotar } from "../../src/lib/motor/cotacao.ts";
import { indicadores } from "../../src/lib/motor/relatorios.ts";
import { criarReserva } from "../../src/lib/motor/reservas.ts";

// ------------------------------------------------------------ indicadores

test("indicadores: ocupação, ADR e RevPAR contam só reservas confirmadas e descontam bloqueios", async () => {
  const { db, fechar } = await bancoDeTeste();
  try {
    const [s1, s2] = await semearSuites(db, 2, 20000);
    const agora = new Date("2027-03-01T12:00:00Z");
    const c = await cotar(db, { checkin: "2027-03-10", checkout: "2027-03-12", unidades: [{ suiteId: s1, adultos: 2, idadesCriancas: [] }], contexto: "painel", agora });
    assert.ok(c.ok);
    const r = await criarReserva(db, { cotacao: c.cotacao, hospede: { nome: "Teste Um", email: "t1@exemplo.com" }, canal: "painel", status: "confirmada", criadaPor: "teste", agora });
    assert.ok(r.ok);
    const b = await criarBloqueio(db, { suiteId: s2, inicio: "2027-03-10", fim: "2027-03-11", tipo: "manutencao", motivo: "x", por: "teste", agora });
    assert.ok(b.ok);
    const i = await indicadores(db, "2027-03-10", "2027-03-12");
    assert.equal(i.noitesPossiveis, 4);
    assert.equal(i.noitesBloqueadas, 1);
    assert.equal(i.noitesDisponiveis, 3);
    assert.equal(i.noitesVendidas, 2);
    assert.equal(i.receitaDiarias, 40000);
    assert.equal(i.adr, 20000);
    assert.equal(i.revpar, Math.round(40000 / 3));
  } finally {
    await fechar();
  }
});
