// Motor de tarifas (puro, determinístico). O servidor SEMPRE recalcula o preço com esta função;
// valores enviados pelo navegador nunca são usados para cobrar.
//
// Ordem de prioridade do preço de cada noite (configurável pela prioridade das temporadas):
//   1. Preço manual da unidade naquela noite (tarifas_diarias)
//   2. Temporadas aplicáveis (pacote/evento/feriado/alta/baixa/especial), maior prioridade vence;
//      empate: a mais específica (unidade > categoria > geral), depois o menor id
//   3. Preço por dia da semana da unidade
//   4. Preço base da unidade
// Depois do preço da noite: acréscimos por hóspede adicional e por criança pagante.
// Descontos (regras automáticas e cupom) incidem sobre o subtotal das diárias e nunca o deixam negativo.
// Taxas obrigatórias são somadas ao final e mostradas desde a cotação.

import { diaDaSemana, diferencaDias, noitesDoPeriodo } from "./datas.ts";

export type SuiteTarifa = {
  id: number;
  categoriaId: number;
  precoBase: number;
  precoHospedeAdicional: number;
  precoCrianca: number;
  hospedesInclusos: number;
  precosSemana: Partial<Record<number, number>>;
};

export type Temporada = {
  id: number;
  nome: string;
  tipo: string;
  inicio: string;
  fim: string; // exclusivo
  prioridade: number;
  modo: "fixo" | "percentual";
  valor: number;
  precosSemana: Partial<Record<number, number>> | null;
  categoriaId: number | null;
  suiteId: number | null;
  noitesMin: number | null;
  noitesMax: number | null;
};

export type RegraDesconto = { id: number; nome: string; tipo: "estadia_longa" | "antecedencia" | "ultima_hora"; parametro: number; percentualBps: number; acumulavel: boolean };

export type CupomTarifa = {
  codigo: string;
  tipo: "percentual" | "fixo";
  valor: number;
  acumulavel: boolean;
};

export type Taxa = { nome: string; tipo: "reserva" | "noite" | "pessoa_noite" | "percentual"; valor: number };

export type PoliticaCriancas = { idadeGratuita: number }; // crianças com idade < idadeGratuita não pagam

export type ServicoEscolhido = { id: number; nome: string; preco: number; cobranca: "reserva" | "pessoa" | "diaria" | "quantidade"; quantidade: number };

export type EntradaCotacao = {
  suite: SuiteTarifa;
  checkin: string;
  checkout: string;
  adultos: number;
  idadesCriancas: number[];
  temporadas: Temporada[];
  manuais: Record<string, number>; // noite → preço
  politicaCriancas: PoliticaCriancas;
};

export type Diaria = { noite: string; base: number; extras: number; valor: number; regra: string };

export function temporadaAplica(t: Temporada, suite: Pick<SuiteTarifa, "id" | "categoriaId">, noite: string) {
  if (noite < t.inicio || noite >= t.fim) return false;
  if (t.suiteId != null && t.suiteId !== suite.id) return false;
  if (t.categoriaId != null && t.categoriaId !== suite.categoriaId) return false;
  return true;
}

const especificidade = (t: Temporada) => (t.suiteId != null ? 2 : t.categoriaId != null ? 1 : 0);

export function ordenarTemporadas(lista: Temporada[]) {
  return [...lista].sort((a, b) => b.prioridade - a.prioridade || especificidade(b) - especificidade(a) || a.id - b.id);
}

// Preço da noite antes dos acréscimos por hóspede, com a regra que o definiu.
export function precoDaNoite(suite: SuiteTarifa, noite: string, temporadas: Temporada[], manuais: Record<string, number>) {
  if (manuais[noite] != null) return { valor: manuais[noite], regra: "manual" };
  const dow = diaDaSemana(noite);
  const semana = suite.precosSemana[dow];
  const referencia = semana ?? suite.precoBase;
  const t = ordenarTemporadas(temporadas).find((x) => temporadaAplica(x, suite, noite));
  if (t) {
    if (t.modo === "fixo") return { valor: t.precosSemana?.[dow] ?? t.valor, regra: `temporada:${t.id}` };
    return { valor: Math.max(0, Math.round((referencia * (10_000 + t.valor)) / 10_000)), regra: `temporada:${t.id}` };
  }
  if (semana != null) return { valor: semana, regra: "semana" };
  return { valor: suite.precoBase, regra: "base" };
}

// Distribui os hóspedes: os inclusos cobrem adultos primeiro, depois crianças pagantes.
export function hospedesCobrados(suite: SuiteTarifa, adultos: number, idades: number[], pol: PoliticaCriancas) {
  const pagantes = idades.filter((i) => i >= pol.idadeGratuita).length;
  let vagas = Math.max(1, suite.hospedesInclusos);
  const adultosExtras = Math.max(0, adultos - vagas);
  vagas = Math.max(0, vagas - adultos);
  const criancasExtras = Math.max(0, pagantes - vagas);
  return { adultosExtras, criancasExtras, gratuitas: idades.length - pagantes };
}

export function calcularDiarias(e: EntradaCotacao): Diaria[] {
  const { adultosExtras, criancasExtras } = hospedesCobrados(e.suite, e.adultos, e.idadesCriancas, e.politicaCriancas);
  const extras = adultosExtras * e.suite.precoHospedeAdicional + criancasExtras * e.suite.precoCrianca;
  return noitesDoPeriodo(e.checkin, e.checkout).map((noite) => {
    const p = precoDaNoite(e.suite, noite, e.temporadas, e.manuais);
    return { noite, base: p.valor, extras, valor: p.valor + extras, regra: p.regra };
  });
}

export type DescontoAplicado = { nome: string; valor: number; origem: "regra" | "cupom" };

// Regras automáticas: entre as não acumuláveis vale a maior; as acumuláveis somam.
export function descontosDeRegras(regras: RegraDesconto[], subtotal: number, noites: number, diasAntecedencia: number): DescontoAplicado[] {
  const aplicaveis = regras.filter((r) =>
    r.tipo === "estadia_longa" ? noites >= r.parametro : r.tipo === "antecedencia" ? diasAntecedencia >= r.parametro : diasAntecedencia <= r.parametro,
  );
  const valor = (r: RegraDesconto) => Math.floor((subtotal * r.percentualBps) / 10_000);
  const exclusivas = aplicaveis.filter((r) => !r.acumulavel).sort((a, b) => b.percentualBps - a.percentualBps || a.id - b.id);
  const lista = [...(exclusivas[0] ? [exclusivas[0]] : []), ...aplicaveis.filter((r) => r.acumulavel)];
  return lista.map((r) => ({ nome: r.nome, valor: valor(r), origem: "regra" as const }));
}

export function valorCupom(c: CupomTarifa, base: number) {
  return Math.min(base, c.tipo === "percentual" ? Math.floor((base * c.valor) / 10_000) : c.valor);
}

export function calcularServico(s: ServicoEscolhido, noites: number, pessoas: number) {
  const q = Math.max(1, Math.floor(s.quantidade));
  const mult = s.cobranca === "reserva" ? 1 : s.cobranca === "pessoa" ? pessoas : s.cobranca === "diaria" ? noites : q;
  return s.preco * (s.cobranca === "quantidade" ? 1 : mult) * (s.cobranca === "quantidade" ? q : 1);
}

export function calcularTaxas(taxas: Taxa[], subtotalLiquido: number, noites: number, pessoas: number) {
  return taxas.map((t) => {
    const v = t.tipo === "reserva" ? t.valor : t.tipo === "noite" ? t.valor * noites : t.tipo === "pessoa_noite" ? t.valor * noites * pessoas : Math.round((subtotalLiquido * t.valor) / 10_000);
    return { nome: t.nome, valor: Math.max(0, v) };
  });
}

export type ModeloPagamento = { modelo: "integral" | "sinal" | "fixo" | "manual"; sinalBps: number; valorFixo: number };

export function valorAntecipado(total: number, m: ModeloPagamento) {
  if (total <= 0) return 0;
  if (m.modelo === "integral") return total;
  if (m.modelo === "sinal") return Math.min(total, Math.max(1, Math.round((total * m.sinalBps) / 10_000)));
  if (m.modelo === "fixo") return Math.min(total, Math.max(0, m.valorFixo));
  return 0;
}

export type Orcamento = {
  diarias: Diaria[];
  noites: number;
  subtotal: number;
  descontos: DescontoAplicado[];
  totalDescontos: number;
  taxas: { nome: string; valor: number }[];
  totalTaxas: number;
  servicos: { id: number; nome: string; quantidade: number; total: number }[];
  totalServicos: number;
  total: number;
  antecipado: number;
  saldo: number;
};

export function montarOrcamento(args: {
  diarias: Diaria[];
  pessoas: number;
  regras: RegraDesconto[];
  diasAntecedencia: number;
  cupom: CupomTarifa | null;
  taxas: Taxa[];
  servicos: ServicoEscolhido[];
  pagamento: ModeloPagamento;
}): Orcamento {
  const noites = args.diarias.length;
  const subtotal = args.diarias.reduce((t, d) => t + d.valor, 0);
  let descontos = descontosDeRegras(args.regras, subtotal, noites, args.diasAntecedencia);
  if (args.cupom) {
    const somaRegras = descontos.reduce((t, d) => t + d.valor, 0);
    if (args.cupom.acumulavel) {
      descontos.push({ nome: `Cupom ${args.cupom.codigo}`, valor: valorCupom(args.cupom, subtotal - somaRegras), origem: "cupom" });
    } else {
      // Cupom não acumulável: vale o que for melhor para o hóspede (cupom sozinho ou regras automáticas).
      const sozinho = valorCupom(args.cupom, subtotal);
      if (sozinho >= somaRegras) descontos = [{ nome: `Cupom ${args.cupom.codigo}`, valor: sozinho, origem: "cupom" }];
    }
  }
  // Nunca deixa o subtotal negativo.
  let restante = subtotal;
  descontos = descontos.map((d) => {
    const v = Math.min(restante, Math.max(0, d.valor));
    restante -= v;
    return { ...d, valor: v };
  }).filter((d) => d.valor > 0);
  const totalDescontos = subtotal - restante;
  const taxas = calcularTaxas(args.taxas, restante, noites, args.pessoas);
  const totalTaxas = taxas.reduce((t, x) => t + x.valor, 0);
  const servicos = args.servicos.map((s) => ({ id: s.id, nome: s.nome, quantidade: s.quantidade, total: calcularServico(s, noites, args.pessoas) }));
  const totalServicos = servicos.reduce((t, s) => t + s.total, 0);
  const total = restante + totalTaxas + totalServicos;
  const antecipado = valorAntecipado(total, args.pagamento);
  return { diarias: args.diarias, noites, subtotal, descontos, totalDescontos, taxas, totalTaxas, servicos, totalServicos, total, antecipado, saldo: total - antecipado };
}

export const diasDeAntecedencia = (hoje: string, checkin: string) => diferencaDias(hoje, checkin);
