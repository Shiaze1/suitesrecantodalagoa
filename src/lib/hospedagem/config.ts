// Configurações comerciais e operacionais (gravadas em config.chave = "reservas" e "site").
// Os valores padrão são CONSERVADORES: vendas pelo site começam FECHADAS e nada é afirmado sobre
// o estabelecimento até o proprietário preencher. Itens marcados "pendente" aparecem no assistente.

import type { Taxa } from "./tarifas.ts";

export type MetodosPagamento = { pix: boolean; cartao: boolean; boleto: boolean };

export type ConfigReservas = {
  vendasAbertas: boolean;
  fuso: string;
  horaCheckin: string | null; // null = pendente (proprietário define)
  horaCheckout: string | null;
  antecedenciaMinHoras: number;
  janelaMaxDias: number;
  maxSuitesPorReserva: number;
  minutosBloqueioPix: number;
  minutosBloqueioCartao: number;
  modeloPagamento: "integral" | "sinal" | "fixo" | "manual";
  sinalBps: number;
  valorFixo: number;
  saldoAte: "checkin" | "dias_antes";
  saldoDiasAntes: number;
  politicaCriancas: { idadeGratuita: number };
  taxas: Taxa[];
  metodos: MetodosPagamento;
  parcelasMax: number;
  parcelasSemJuros: number;
  jurosMensal: number;
  parcelaMinima: number;
  limitePendentesPorPessoa: number;
  confirmarPagamentoTardio: boolean; // readquire as noites se livres; senão, estorno
  cancelamentoOnline: boolean; // hóspede pode SOLICITAR cancelamento pelo site
  automacoes: Record<string, boolean>;
};

export const configReservasPadrao: ConfigReservas = {
  vendasAbertas: false,
  fuso: "America/Sao_Paulo",
  horaCheckin: null,
  horaCheckout: null,
  antecedenciaMinHoras: 4,
  janelaMaxDias: 365,
  maxSuitesPorReserva: 3,
  minutosBloqueioPix: 30,
  minutosBloqueioCartao: 30,
  modeloPagamento: "integral",
  sinalBps: 3000,
  valorFixo: 0,
  saldoAte: "checkin",
  saldoDiasAntes: 0,
  politicaCriancas: { idadeGratuita: 6 },
  taxas: [],
  metodos: { pix: true, cartao: true, boleto: false },
  parcelasMax: 1,
  parcelasSemJuros: 1,
  jurosMensal: 0,
  parcelaMinima: 5000,
  limitePendentesPorPessoa: 3,
  confirmarPagamentoTardio: true,
  cancelamentoOnline: true,
  automacoes: {
    expiracao: true, // essencial: não pode ser desligada (ver automacoes.ts)
    voucher: true,
    lembretePagamento: true,
    lembreteCheckin: true,
    lembreteCheckout: false,
    avaliacao: false,
    limpezaAposCheckout: true,
    alertaLimpeza: true,
    alertaSaldo: true,
    conciliacao: true,
    ical: true,
  },
};

export const HORA_CHECKIN_FALLBACK = "14:00";
export const HORA_CHECKOUT_FALLBACK = "12:00";

export function mesclarConfigReservas(salvo: Partial<ConfigReservas> | undefined): ConfigReservas {
  const c = { ...configReservasPadrao, ...(salvo ?? {}) };
  c.politicaCriancas = { ...configReservasPadrao.politicaCriancas, ...(salvo?.politicaCriancas ?? {}) };
  c.metodos = { ...configReservasPadrao.metodos, ...(salvo?.metodos ?? {}) };
  c.automacoes = { ...configReservasPadrao.automacoes, ...(salvo?.automacoes ?? {}), expiracao: true };
  return c;
}

export type ConfigSite = {
  nome: string;
  nomeCurto: string;
  slogan: string;
  razaoSocial: string;
  cnpj: string;
  cadastur: string;
  telefone: string;
  whatsapp: string;
  email: string;
  endereco: string;
  cidade: string;
  uf: string;
  cep: string;
  latitude: number | null;
  longitude: number | null;
  ocultarCoordenadas: boolean;
  orientacoesChegada: string;
  estacionamento: string;
  instrucoesEspeciais: string;
  horarioAtendimento: string;
  instagram: string;
  facebook: string;
  tiktok: string;
  youtube: string;
  mensagemWhatsApp: string;
  whatsappFlutuante: boolean;
  logo: string;
  favicon: string;
  encarregadoDados: string;
  googleAnalyticsId: string;
  metaPixelId: string;
  searchConsole: string;
  publicado: boolean; // site em modo prévia até o proprietário publicar
};

export const configSitePadrao: ConfigSite = {
  nome: "Suítes Recanto da Lagoa",
  nomeCurto: "Suítes Recanto da Lagoa",
  slogan: "Seu refúgio em cada temporada.",
  razaoSocial: "",
  cnpj: "",
  cadastur: "",
  telefone: "",
  whatsapp: "",
  email: "",
  endereco: "",
  cidade: "",
  uf: "",
  cep: "",
  latitude: null,
  longitude: null,
  ocultarCoordenadas: false,
  orientacoesChegada: "",
  estacionamento: "",
  instrucoesEspeciais: "",
  horarioAtendimento: "",
  instagram: "https://www.instagram.com/pepe_suitesrecantodalagoa/",
  facebook: "",
  tiktok: "",
  youtube: "",
  mensagemWhatsApp: "Olá! Vim pelo site da Suítes Recanto da Lagoa e gostaria de informações sobre hospedagem.",
  whatsappFlutuante: true,
  logo: "",
  favicon: "",
  encarregadoDados: "",
  googleAnalyticsId: "",
  metaPixelId: "",
  searchConsole: "",
  publicado: false,
};
