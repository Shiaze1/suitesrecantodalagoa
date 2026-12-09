// Regras de estadia (puras): datas, capacidade, estadia mínima/máxima, antecedência,
// janela de venda e fechamentos de chegada/saída/venda. Devolvem mensagens claras para o hóspede.

import { dataValida, diferencaDias, horasAte, noitesDoPeriodo } from "./datas.ts";
import { temporadaAplica, type Temporada } from "./tarifas.ts";

export type SuiteRegras = {
  id: number;
  categoriaId: number;
  capacidadeMax: number;
  adultosMax: number;
  criancasMax: number;
  noitesMin: number;
  noitesMax: number;
};

export type Restricao = { data: string; suiteId: number | null; fechadoVenda: boolean; fechadoChegada: boolean; fechadoSaida: boolean; noitesMin: number | null };

export type ConfigReserva = {
  antecedenciaMinHoras: number; // horas antes do horário de check-in
  janelaMaxDias: number; // até quantos dias à frente se vende
  horaCheckin: string; // "14:00"
  vendasAbertas: boolean;
  fuso: string;
};

export type ErroRegra = { codigo: string; mensagem: string };

export function validarPeriodo(checkin: string, checkout: string, cfg: ConfigReserva, agora?: Date, painel = false): ErroRegra | null {
  if (!dataValida(checkin) || !dataValida(checkout)) return { codigo: "data_invalida", mensagem: "Informe datas válidas de entrada e saída." };
  if (checkout <= checkin) return { codigo: "periodo_invalido", mensagem: "A data de saída deve ser depois da data de entrada." };
  const horas = horasAte(checkin, cfg.horaCheckin, cfg.fuso, agora);
  // O painel pode lançar reservas para hoje mesmo após o horário (hóspede no balcão), nunca no passado.
  if (painel) {
    if (horasAte(checkin, "23:59", cfg.fuso, agora) < 0) return { codigo: "passado", mensagem: "A data de entrada já passou." };
    return null;
  }
  if (horasAte(checkin, "23:59", cfg.fuso, agora) < 0) return { codigo: "passado", mensagem: "A data de entrada já passou." };
  if (horas < cfg.antecedenciaMinHoras) {
    return { codigo: "antecedencia", mensagem: `Reservas pelo site precisam de pelo menos ${cfg.antecedenciaMinHoras} h de antecedência do check-in. Fale conosco pelo WhatsApp.` };
  }
  const hoje = new Date(agora ?? Date.now());
  const dias = diferencaDias(new Intl.DateTimeFormat("en-CA", { timeZone: cfg.fuso }).format(hoje), checkin);
  if (dias > cfg.janelaMaxDias) return { codigo: "janela", mensagem: `Aceitamos reservas com até ${cfg.janelaMaxDias} dias de antecedência.` };
  if (!cfg.vendasAbertas) return { codigo: "vendas_fechadas", mensagem: "As reservas pelo site estão temporariamente fechadas." };
  return null;
}

export function validarOcupacao(s: SuiteRegras, adultos: number, criancas: number): ErroRegra | null {
  if (!Number.isInteger(adultos) || adultos < 1) return { codigo: "adultos", mensagem: "Informe ao menos 1 adulto." };
  if (!Number.isInteger(criancas) || criancas < 0) return { codigo: "criancas", mensagem: "Quantidade de crianças inválida." };
  if (adultos > s.adultosMax) return { codigo: "capacidade", mensagem: `Esta acomodação aceita no máximo ${s.adultosMax} adulto(s).` };
  if (criancas > s.criancasMax) return { codigo: "capacidade", mensagem: `Esta acomodação aceita no máximo ${s.criancasMax} criança(s).` };
  if (adultos + criancas > s.capacidadeMax) return { codigo: "capacidade", mensagem: `Esta acomodação comporta no máximo ${s.capacidadeMax} hóspede(s).` };
  return null;
}

const daSuite = (r: Restricao, suiteId: number) => r.suiteId == null || r.suiteId === suiteId;

export function validarEstadia(
  s: SuiteRegras,
  checkin: string,
  checkout: string,
  temporadas: Temporada[],
  restricoes: Restricao[],
  painel = false,
): ErroRegra | null {
  const noites = noitesDoPeriodo(checkin, checkout);
  const n = noites.length;
  const doDia = (d: string) => restricoes.filter((r) => r.data === d && daSuite(r, s.id));
  // Fechamento de venda bloqueia qualquer noite, inclusive para o painel (use bloqueio/override explícito).
  for (const noite of noites) {
    if (doDia(noite).some((r) => r.fechadoVenda)) return { codigo: "fechado", mensagem: "Há datas fechadas para venda neste período." };
  }
  if (painel) return null; // demais restrições comerciais são orientativas para lançamentos do painel
  if (doDia(checkin).some((r) => r.fechadoChegada)) return { codigo: "fechado_chegada", mensagem: "Não há check-in disponível nesta data. Escolha outra data de entrada." };
  if (doDia(checkout).some((r) => r.fechadoSaida)) return { codigo: "fechado_saida", mensagem: "Não há check-out disponível nesta data. Escolha outra data de saída." };
  let min = s.noitesMin;
  let max = s.noitesMax;
  for (const noite of noites) {
    for (const t of temporadas.filter((x) => temporadaAplica(x, s, noite))) {
      if (t.noitesMin) min = Math.max(min, t.noitesMin);
      if (t.noitesMax) max = Math.min(max, t.noitesMax);
    }
  }
  for (const r of doDia(checkin)) if (r.noitesMin) min = Math.max(min, r.noitesMin);
  if (n < min) return { codigo: "estadia_minima", mensagem: `Para estas datas a estadia mínima é de ${min} noite(s).` };
  if (n > max) return { codigo: "estadia_maxima", mensagem: `Para estas datas a estadia máxima é de ${max} noite(s).` };
  return null;
}
