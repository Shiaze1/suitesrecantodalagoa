import assert from "node:assert/strict";
import { test } from "node:test";
import { validarEstadia, validarOcupacao, validarPeriodo } from "../../src/lib/hospedagem/regras.ts";

const cfg = { antecedenciaMinHoras: 4, janelaMaxDias: 365, horaCheckin: "14:00", vendasAbertas: true, fuso: "America/Sao_Paulo" };
const agora = new Date("2027-01-10T12:00:00Z"); // 09:00 em São Paulo
const s = { id: 1, categoriaId: 1, capacidadeMax: 4, adultosMax: 3, criancasMax: 2, noitesMin: 2, noitesMax: 10 };

test("período: passado, invertido, antecedência e janela", () => {
  assert.equal(validarPeriodo("2027-01-09", "2027-01-11", cfg, agora)?.codigo, "passado");
  assert.equal(validarPeriodo("2027-01-12", "2027-01-11", cfg, agora)?.codigo, "periodo_invalido");
  assert.equal(validarPeriodo("2027-01-10", "2027-01-12", cfg, agora), null); // 5 h antes do check-in
  assert.equal(validarPeriodo("2027-01-10", "2027-01-12", { ...cfg, antecedenciaMinHoras: 6 }, agora)?.codigo, "antecedencia");
  assert.equal(validarPeriodo("2028-02-01", "2028-02-03", cfg, agora)?.codigo, "janela");
  assert.equal(validarPeriodo("2027-01-20", "2027-01-22", { ...cfg, vendasAbertas: false }, agora)?.codigo, "vendas_fechadas");
  assert.equal(validarPeriodo("2027-01-10", "2027-01-12", { ...cfg, antecedenciaMinHoras: 99 }, agora, true), null); // painel
});

test("capacidade", () => {
  assert.equal(validarOcupacao(s, 3, 1), null);
  assert.equal(validarOcupacao(s, 4, 0)?.codigo, "capacidade");
  assert.equal(validarOcupacao(s, 2, 3)?.codigo, "capacidade");
  assert.equal(validarOcupacao(s, 3, 2)?.codigo, "capacidade");
  assert.equal(validarOcupacao(s, 0, 1)?.codigo, "adultos");
});

test("estadia mínima/máxima, temporada e fechamentos", () => {
  assert.equal(validarEstadia(s, "2027-01-20", "2027-01-21", [], [])?.codigo, "estadia_minima");
  assert.equal(validarEstadia(s, "2027-01-20", "2027-01-22", [], []), null);
  assert.equal(validarEstadia(s, "2027-01-20", "2027-02-02", [], [])?.codigo, "estadia_maxima");
  const carnaval = { id: 1, nome: "Carnaval", tipo: "feriado", inicio: "2027-02-05", fim: "2027-02-10", prioridade: 1, modo: "fixo" as const, valor: 1, precosSemana: null, categoriaId: null, suiteId: null, noitesMin: 4, noitesMax: null };
  assert.equal(validarEstadia(s, "2027-02-06", "2027-02-09", [carnaval], [])?.codigo, "estadia_minima");
  const r = (x: object) => ({ data: "2027-01-20", suiteId: null, fechadoVenda: false, fechadoChegada: false, fechadoSaida: false, noitesMin: null, ...x });
  assert.equal(validarEstadia(s, "2027-01-20", "2027-01-22", [], [r({ fechadoChegada: true })])?.codigo, "fechado_chegada");
  assert.equal(validarEstadia(s, "2027-01-18", "2027-01-20", [], [r({ fechadoSaida: true })])?.codigo, "fechado_saida");
  assert.equal(validarEstadia(s, "2027-01-19", "2027-01-21", [], [r({ fechadoVenda: true })])?.codigo, "fechado");
  assert.equal(validarEstadia(s, "2027-01-19", "2027-01-21", [], [r({ fechadoVenda: true, suiteId: 2 })]), null); // de outra suíte
  assert.equal(validarEstadia(s, "2027-01-20", "2027-01-21", [], [], true), null); // painel: orientativo
});
