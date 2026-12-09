import assert from "node:assert/strict";
import { test } from "node:test";
import { lerReais } from "../../src/lib/format.ts";
import { aplicarModelo, corpoParaHtml, variaveisInvalidas } from "../../src/lib/modelos-mensagem.ts";
import { opcoesParcelamento } from "../../src/lib/parcelamento.ts";

test("valores monetários em centavos inteiros", () => {
  assert.equal(lerReais("1.234,56"), 123456);
  assert.equal(lerReais("1234.5"), 123450);
  assert.equal(lerReais("R$ 300"), 30000);
  assert.ok(Number.isNaN(lerReais("abc")));
  assert.ok(Number.isNaN(lerReais("1,234")));
});

test("modelos: só variáveis permitidas e conteúdo escapado (sem injeção)", () => {
  assert.deepEqual(variaveisInvalidas("Olá {{nome}} {{senha}} {{codigo}}"), ["senha"]);
  assert.equal(aplicarModelo("Oi {{nome}}, {{x}}!", { nome: "Ana" }), "Oi Ana, !");
  const html = corpoParaHtml(aplicarModelo("{{nome}}", { nome: '<script>alert(1)</script>' }));
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;script&gt;"));
});

test("parcelamento respeita máximo e parcela mínima", () => {
  const o = opcoesParcelamento(30000, { parcelasMax: 6, parcelasSemJuros: 6, jurosMensal: 0, parcelaMinima: 10000 });
  assert.deepEqual(o.map((x) => x.parcelas), [1, 2, 3]);
  assert.ok(o.every((x) => x.juros === 0 && x.total === 30000));
});
