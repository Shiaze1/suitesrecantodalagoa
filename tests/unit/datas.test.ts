import assert from "node:assert/strict";
import { test } from "node:test";
import { agoraNoFuso, dataValida, diaDaSemana, diferencaDias, horasAte, noitesDoPeriodo, somarDias, sobrepoe } from "../../src/lib/hospedagem/datas.ts";

test("check-out não é noite ocupada: 10→13 de janeiro = 3 diárias", () => {
  assert.deepEqual(noitesDoPeriodo("2027-01-10", "2027-01-13"), ["2027-01-10", "2027-01-11", "2027-01-12"]);
});

test("datas inválidas", () => {
  for (const d of ["2027-02-29", "2027-13-01", "2027-00-10", "27-01-01", "2027-1-1", "", null, "2027-04-31"]) assert.equal(dataValida(d), false, String(d));
  assert.equal(dataValida("2028-02-29"), true); // ano bissexto
  assert.deepEqual(noitesDoPeriodo("2027-01-13", "2027-01-10"), []);
  assert.deepEqual(noitesDoPeriodo("2027-01-10", "2027-01-10"), []);
});

test("ano bissexto, virada de mês e de ano", () => {
  assert.deepEqual(noitesDoPeriodo("2028-02-28", "2028-03-01"), ["2028-02-28", "2028-02-29"]);
  assert.deepEqual(noitesDoPeriodo("2027-02-28", "2027-03-01"), ["2027-02-28"]);
  assert.deepEqual(noitesDoPeriodo("2026-12-30", "2027-01-02"), ["2026-12-30", "2026-12-31", "2027-01-01"]);
  assert.equal(somarDias("2027-01-31", 1), "2027-02-01");
  assert.equal(diferencaDias("2026-12-31", "2027-01-01"), 1);
  assert.equal(diferencaDias("2028-01-01", "2029-01-01"), 366);
});

test("dia da semana sem depender de fuso", () => {
  assert.equal(diaDaSemana("2027-01-10"), 0); // domingo
  assert.equal(diaDaSemana("2026-12-09"), 3); // quarta
});

test("sobreposição semiaberta [a,b)", () => {
  assert.equal(sobrepoe("2027-01-10", "2027-01-13", "2027-01-13", "2027-01-15"), false); // consecutivas
  assert.equal(sobrepoe("2027-01-10", "2027-01-13", "2027-01-12", "2027-01-15"), true); // parcial
  assert.equal(sobrepoe("2027-01-10", "2027-01-20", "2027-01-12", "2027-01-15"), true); // contém
  assert.equal(sobrepoe("2027-01-12", "2027-01-15", "2027-01-10", "2027-01-20"), true); // contida
});

test("hoje comercial em America/Sao_Paulo (UTC−3) não salta de dia", () => {
  // 02:30 UTC de 10/01 ainda é 23:30 de 09/01 em São Paulo.
  const t = new Date("2027-01-10T02:30:00Z");
  assert.deepEqual(agoraNoFuso("America/Sao_Paulo", t), { data: "2027-01-09", hora: "23:30" });
  assert.equal(horasAte("2027-01-10", "14:00", "America/Sao_Paulo", t), 14.5);
});
