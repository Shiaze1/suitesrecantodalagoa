// Aparência do site editável no painel, com RASCUNHO e PUBLICADA (config "aparencia").
// O site mostra a publicada; o proprietário logado vê o rascunho em /?previa=1.
import type { CoresPersonalizadas, IdTema } from "./temas.ts";

export const SECOES = {
  suites: "Suítes em destaque",
  sobre: "Apresentação da propriedade",
  comodidades: "Comodidades e diferenciais",
  galeria: "Galeria e vídeos",
  pacotes: "Pacotes e temporadas",
  regiao: "Conheça a região",
  localizacao: "Localização",
  depoimentos: "Depoimentos",
  instagram: "Redes sociais",
  cta: "Encerramento comercial",
} as const;

export type IdSecao = keyof typeof SECOES;
export type ConfigSecao = { id: IdSecao; ativo: boolean; titulo: string; descricao: string; espaco: "compacto" | "normal" | "amplo" };

export type Hero = {
  tipo: "gradiente" | "imagem" | "carrossel" | "video";
  midias: number[]; // ids de imagens (ordem = apresentação)
  midiaMobile: number | null;
  video: number | null;
  poster: number | null;
  transicaoSeg: number;
  escurecimento: number; // 0–80 (%)
  desfoque: number; // 0–8 (px)
  posicao: "center" | "top" | "bottom";
  altura: "media" | "alta" | "tela";
  titulo: string;
  subtitulo: string;
  botaoPrincipal: string;
  botaoSecundario: string;
};

export type Aparencia = {
  tema: IdTema;
  cores: CoresPersonalizadas;
  fonteTitulo: "playfair" | "cormorant" | "tema";
  fonteTexto: "inter" | "manrope" | "tema";
  cabecalhoTransparente: boolean;
  hero: Hero;
  secoes: ConfigSecao[];
  sobre: { titulo: string; texto: string; midias: number[]; proprietarios: string };
  cta: { titulo: string; texto: string; botao: string };
  rodapeTexto: string;
  instagramPosts: { midia: number; link: string; legenda: string }[];
};

const secao = (id: IdSecao, titulo: string, descricao = "", ativo = true): ConfigSecao => ({ id, ativo, titulo, descricao, espaco: "normal" });

export const aparenciaPadrao: Aparencia = {
  tema: "natural",
  cores: {},
  fonteTitulo: "tema",
  fonteTexto: "tema",
  cabecalhoTransparente: true,
  hero: {
    tipo: "gradiente", midias: [], midiaMobile: null, video: null, poster: null, transicaoSeg: 7, escurecimento: 45, desfoque: 0, posicao: "center", altura: "alta",
    titulo: "Encontre seu refúgio em cada temporada.",
    subtitulo: "Conheça nossas acomodações e reserve sua estadia de forma simples, prática e diretamente conosco.",
    botaoPrincipal: "Consultar disponibilidade",
    botaoSecundario: "Conhecer nossas suítes",
  },
  secoes: [
    secao("suites", "Nossas suítes", "Escolha a acomodação ideal para a sua estadia."),
    secao("sobre", "Sobre nós"),
    secao("comodidades", "Comodidades", "O que você encontra durante a hospedagem."),
    secao("galeria", "Galeria"),
    secao("pacotes", "Pacotes e temporadas", "Condições especiais para datas selecionadas."),
    secao("regiao", "Conheça a região"),
    secao("localizacao", "Como chegar"),
    secao("depoimentos", "O que dizem nossos hóspedes"),
    secao("instagram", "Acompanhe no Instagram"),
    secao("cta", "Sua próxima temporada começa aqui"),
  ],
  sobre: { titulo: "Sobre a Pepe Suítes", texto: "", midias: [], proprietarios: "" },
  cta: { titulo: "Sua próxima temporada começa aqui.", texto: "Consulte as datas disponíveis e encontre a acomodação ideal para sua estadia.", botao: "Consultar disponibilidade" },
  rodapeTexto: "",
  instagramPosts: [],
};

export function mesclarAparencia(a: Partial<Aparencia> | undefined): Aparencia {
  const base = structuredClone(aparenciaPadrao);
  if (!a) return base;
  const secoes = Array.isArray(a.secoes) ? a.secoes.filter((s) => s.id in SECOES) : base.secoes;
  // Seções novas (versões futuras) entram no fim, desativadas.
  for (const s of base.secoes) if (!secoes.some((x) => x.id === s.id)) secoes.push({ ...s, ativo: false });
  return { ...base, ...a, cores: { ...(a.cores ?? {}) }, hero: { ...base.hero, ...(a.hero ?? {}) }, sobre: { ...base.sobre, ...(a.sobre ?? {}) }, cta: { ...base.cta, ...(a.cta ?? {}) }, secoes, instagramPosts: a.instagramPosts ?? [] };
}

export type EstadoAparencia = { publicada: Aparencia; rascunho: Aparencia; publicadaEm: string | null };
