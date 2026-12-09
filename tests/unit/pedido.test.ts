import assert from "node:assert/strict";
import { test } from "node:test";
import { escreverUnidade, lerBusca, lerUnidades } from "../../src/lib/pedido.ts";

test("lê busca e ignora valores inválidos", () => {
  assert.deepEqual(lerBusca({ checkin: "2027-01-10", checkout: "2027-01-12", adultos: "3", criancas: "5,x,8,40" }), { checkin: "2027-01-10", checkout: "2027-01-12", adultos: 3, idades: [5, 8], valida: true });
  assert.equal(lerBusca({ checkin: "2027-01-12", checkout: "2027-01-10" }).valida, false);
  assert.equal(lerBusca({ checkin: "2027-02-30", checkout: "2027-03-02" }).valida, false);
});

test("lê unidades u=ID:ADULTOS:IDADES", () => {
  assert.deepEqual(lerUnidades(["3:2:5,7", "x:1", "4:0", "9:1:"]), [{ suiteId: 3, adultos: 2, idadesCriancas: [5, 7] }, { suiteId: 9, adultos: 1, idadesCriancas: [] }]);
  assert.equal(escreverUnidade({ suiteId: 3, adultos: 2, idadesCriancas: [5, 7] }), "3:2:5,7");
});
