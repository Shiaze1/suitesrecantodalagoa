import assert from "node:assert/strict";
import { test } from "node:test";
import { calcularDiarias, hospedesCobrados, montarOrcamento, precoDaNoite, valorAntecipado, type SuiteTarifa, type Temporada } from "../../src/lib/hospedagem/tarifas.ts";

const suite: SuiteTarifa = { id: 1, categoriaId: 10, precoBase: 20000, precoHospedeAdicional: 5000, precoCrianca: 3000, hospedesInclusos: 2, precosSemana: { 5: 25000, 6: 28000 } };
const temp = (x: Partial<Temporada>): Temporada => ({ id: 1, nome: "T", tipo: "alta", inicio: "2027-01-01", fim: "2027-02-01", prioridade: 0, modo: "fixo", valor: 30000, precosSemana: null, categoriaId: null, suiteId: null, noitesMin: null, noitesMax: null, ...x });
const pol = { idadeGratuita: 6 };

test("prioridade: manual > temporada > dia da semana > base", () => {
  // 2026-12-04 é sexta.
  assert.deepEqual(precoDaNoite(suite, "2026-12-03", [], {}), { valor: 20000, regra: "base" });
  assert.deepEqual(precoDaNoite(suite, "2026-12-04", [], {}), { valor: 25000, regra: "semana" });
  const t = temp({ inicio: "2026-12-01", fim: "2026-12-10" });
  assert.deepEqual(precoDaNoite(suite, "2026-12-04", [t], {}), { valor: 30000, regra: "temporada:1" });
  assert.deepEqual(precoDaNoite(suite, "2026-12-04", [t], { "2026-12-04": 99900 }), { valor: 99900, regra: "manual" });
});

test("temporadas conflitantes: maior prioridade vence; empate → mais específica", () => {
  const geral = temp({ id: 1, prioridade: 5, valor: 30000 });
  const evento = temp({ id: 2, prioridade: 10, valor: 50000, tipo: "evento" });
  assert.equal(precoDaNoite(suite, "2027-01-15", [geral, evento], {}).valor, 50000);
  const daSuite = temp({ id: 3, prioridade: 5, valor: 40000, suiteId: 1 });
  assert.equal(precoDaNoite(suite, "2027-01-15", [geral, daSuite], {}).valor, 40000);
  const outraSuite = temp({ id: 4, prioridade: 99, valor: 1, suiteId: 2 });
  assert.equal(precoDaNoite(suite, "2027-01-15", [geral, outraSuite], {}).valor, 30000);
  const percentual = temp({ id: 5, prioridade: 50, modo: "percentual", valor: -1000 }); // −10% sobre a referência
  assert.equal(precoDaNoite(suite, "2027-01-14", [percentual], {}).valor, 18000); // quinta: base 20000
  assert.equal(precoDaNoite(suite, "2027-01-15", [percentual], {}).valor, 22500); // sexta: semana 25000
  // fim é exclusivo
  assert.notEqual(precoDaNoite(suite, "2027-02-01", [geral], {}).regra, "temporada:1");
});

test("hóspedes adicionais e crianças conforme política", () => {
  assert.deepEqual(hospedesCobrados(suite, 2, [], pol), { adultosExtras: 0, criancasExtras: 0, gratuitas: 0 });
  assert.deepEqual(hospedesCobrados(suite, 3, [10], pol), { adultosExtras: 1, criancasExtras: 1, gratuitas: 0 });
  assert.deepEqual(hospedesCobrados(suite, 2, [3, 8], pol), { adultosExtras: 0, criancasExtras: 1, gratuitas: 1 });
  assert.deepEqual(hospedesCobrados(suite, 1, [8], pol), { adultosExtras: 0, criancasExtras: 0, gratuitas: 0 });
  const d = calcularDiarias({ suite, checkin: "2026-12-02", checkout: "2026-12-04", adultos: 3, idadesCriancas: [10], temporadas: [], manuais: {}, politicaCriancas: pol });
  assert.equal(d.length, 2);
  assert.equal(d[0].valor, 20000 + 5000 + 3000);
});

test("descontos nunca deixam valor negativo; cupom não acumulável usa o melhor", () => {
  const diarias = calcularDiarias({ suite, checkin: "2026-12-01", checkout: "2026-12-04", adultos: 2, idadesCriancas: [], temporadas: [], manuais: {}, politicaCriancas: pol });
  const base = { diarias, pessoas: 2, diasAntecedencia: 30, taxas: [], servicos: [], pagamento: { modelo: "integral" as const, sinalBps: 0, valorFixo: 0 } };
  const regras = [{ id: 1, nome: "Longa", tipo: "estadia_longa" as const, parametro: 3, percentualBps: 1000, acumulavel: false }];
  const o1 = montarOrcamento({ ...base, regras, cupom: null });
  assert.equal(o1.subtotal, 60000);
  assert.equal(o1.totalDescontos, 6000);
  const o2 = montarOrcamento({ ...base, regras, cupom: { codigo: "X", tipo: "fixo", valor: 9_999_999, acumulavel: false } });
  assert.equal(o2.total, 0);
  assert.ok(o2.total >= 0);
  const o3 = montarOrcamento({ ...base, regras, cupom: { codigo: "Y", tipo: "percentual", valor: 500, acumulavel: false } });
  assert.equal(o3.totalDescontos, 6000); // regra (10%) é melhor que cupom (5%)
  const o4 = montarOrcamento({ ...base, regras, cupom: { codigo: "Z", tipo: "percentual", valor: 500, acumulavel: true } });
  assert.equal(o4.totalDescontos, 6000 + 2700);
});

test("taxas obrigatórias, serviços e modelos de pagamento (sinal 30%)", () => {
  const diarias = calcularDiarias({ suite, checkin: "2026-12-01", checkout: "2026-12-03", adultos: 2, idadesCriancas: [], temporadas: [], manuais: {}, politicaCriancas: pol });
  const o = montarOrcamento({
    diarias, pessoas: 2, regras: [], diasAntecedencia: 10, cupom: null,
    taxas: [{ nome: "Limpeza", tipo: "reserva", valor: 5000 }],
    servicos: [{ id: 1, nome: "Café", preco: 2500, cobranca: "diaria", quantidade: 1 }, { id: 2, nome: "Lenha", preco: 1000, cobranca: "quantidade", quantidade: 3 }],
    pagamento: { modelo: "sinal", sinalBps: 3000, valorFixo: 0 },
  });
  assert.equal(o.subtotal, 40000);
  assert.equal(o.totalTaxas, 5000);
  assert.equal(o.totalServicos, 5000 + 3000);
  assert.equal(o.total, 53000);
  assert.equal(o.antecipado, 15900);
  assert.equal(o.saldo, 37100);
  assert.equal(valorAntecipado(100000, { modelo: "sinal", sinalBps: 3000, valorFixo: 0 }), 30000);
  assert.equal(valorAntecipado(100000, { modelo: "fixo", sinalBps: 0, valorFixo: 150000 }), 100000);
  assert.equal(valorAntecipado(100000, { modelo: "manual", sinalBps: 0, valorFixo: 0 }), 0);
});
