import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { mesclarAparencia, type Aparencia, type EstadoAparencia } from "./aparencia";
import { usuarioDaSessao } from "./auth";
import { banco } from "./db";
import type { MarcaPublica } from "@/components/site/cabecalho-inicio";
import { listarMidias, mapearMidia, urlMidia, type Midia } from "./midias";
import { lerConfigBruta, todas } from "./motor/bd";
import { listarSuites, type Suite } from "./motor/catalogo";

export const lerEstadoAparencia = cache(async (): Promise<EstadoAparencia> => {
  const bruto = await lerConfigBruta<{ publicada?: Partial<Aparencia>; rascunho?: Partial<Aparencia>; publicadaEm?: string }>(await banco(), "aparencia");
  const publicada = mesclarAparencia(bruto?.publicada);
  return { publicada, rascunho: bruto?.rascunho ? mesclarAparencia(bruto.rascunho) : publicada, publicadaEm: bruto?.publicadaEm ?? null };
});

// Aparência vista pelo visitante; em modo prévia (somente equipe logada com permissão de site), o rascunho.
export async function aparenciaVisivel(previa: boolean): Promise<{ ap: Aparencia; previa: boolean }> {
  const e = await lerEstadoAparencia();
  if (previa) {
    const u = await usuarioDaSessao();
    if (u?.permissoes.includes("site")) return { ap: e.rascunho, previa: true };
  }
  return { ap: e.publicada, previa: false };
}

export const COOKIE_PREVIA = "srl_previa";

// Prévia ligada por cookie (botão "Ver prévia" do editor de aparência); só vale para equipe com permissão.
export const aparenciaAtual = cache(async () => aparenciaVisivel((await cookies()).get(COOKIE_PREVIA)?.value === "1"));

export type Comodidade = { id: number; chave: string; nome: string; icone: string; grupo: string; ativo: boolean; destaqueHome: boolean; ordem: number };

export const listarComodidades = cache(async (somenteAtivas = false): Promise<Comodidade[]> => {
  const rows = await todas(await banco(), `SELECT * FROM comodidades ${somenteAtivas ? "WHERE ativo = 1" : ""} ORDER BY ordem, nome`);
  return rows.map((r) => ({ id: Number(r.id), chave: String(r.chave), nome: String(r.nome), icone: String(r.icone), grupo: String(r.grupo), ativo: !!r.ativo, destaqueHome: !!r.destaque_home, ordem: Number(r.ordem) }));
});

export async function comodidadesDasSuites(ids: number[]) {
  if (!ids.length) return new Map<number, Comodidade[]>();
  const rows = await todas(await banco(), `SELECT sc.suite_id, c.* FROM suites_comodidades sc JOIN comodidades c ON c.id = sc.comodidade_id WHERE c.ativo = 1 AND sc.suite_id IN (${ids.map(() => "?").join(",")}) ORDER BY c.ordem`, ...ids);
  const m = new Map<number, Comodidade[]>();
  for (const r of rows) {
    const l = m.get(Number(r.suite_id)) ?? [];
    l.push({ id: Number(r.id), chave: String(r.chave), nome: String(r.nome), icone: String(r.icone), grupo: String(r.grupo), ativo: true, destaqueHome: !!r.destaque_home, ordem: Number(r.ordem) });
    m.set(Number(r.suite_id), l);
  }
  return m;
}

export async function midiasDasSuites(ids: number[]) {
  if (!ids.length) return new Map<number, Midia[]>();
  const rows = await todas(await banco(), `SELECT sm.suite_id, m.* FROM suites_midias sm JOIN midias m ON m.id = sm.midia_id WHERE sm.suite_id IN (${ids.map(() => "?").join(",")}) ORDER BY sm.ordem, m.id`, ...ids);
  const mapa = new Map<number, Midia[]>();
  for (const r of rows) {
    const l = mapa.get(Number(r.suite_id)) ?? [];
    l.push(mapearMidia(r));
    mapa.set(Number(r.suite_id), l);
  }
  return mapa;
}

export type SuitePublica = Suite & { fotos: Midia[]; capa: Midia | null; comodidades: Comodidade[] };

export const suitesPublicas = cache(async (): Promise<SuitePublica[]> => {
  const suites = await listarSuites(await banco(), { publicas: true });
  const ids = suites.map((s) => s.id);
  const [fotos, comods] = await Promise.all([midiasDasSuites(ids), comodidadesDasSuites(ids)]);
  return suites.map((s) => {
    const f = fotos.get(s.id) ?? [];
    return { ...s, fotos: f, capa: f.find((m) => m.id === s.capaMidiaId) ?? f.find((m) => m.tipo === "imagem") ?? null, comodidades: comods.get(s.id) ?? [] };
  });
});

export async function midiasPorIds(ids: number[]) {
  const lista = await listarMidias({ ids });
  return ids.map((id) => lista.find((m) => m.id === id)).filter((m): m is Midia => !!m);
}

export type Depoimento = { id: number; nome: string; origem: string; texto: string; nota: number | null; data: string | null };
export async function depoimentosPublicos(): Promise<Depoimento[]> {
  const rows = await todas(await banco(), "SELECT * FROM depoimentos WHERE autorizado = 1 AND publico = 1 ORDER BY ordem, id DESC LIMIT 24");
  return rows.map((r) => ({ id: Number(r.id), nome: String(r.nome), origem: String(r.origem), texto: String(r.texto), nota: r.nota == null ? null : Number(r.nota), data: (r.data as string) ?? null }));
}

export type PontoRegiao = { id: number; nome: string; tipo: string; descricao: string; distanciaKm: number | null; tempoMin: number | null; link: string | null; midiaChave: string | null };
export async function pontosPublicos(): Promise<PontoRegiao[]> {
  const rows = await todas(await banco(), "SELECT p.*, m.chave AS midia_chave FROM pontos_regiao p LEFT JOIN midias m ON m.id = p.midia_id WHERE p.verificado = 1 AND p.publico = 1 ORDER BY p.ordem, p.nome");
  return rows.map((r) => ({ id: Number(r.id), nome: String(r.nome), tipo: String(r.tipo), descricao: String(r.descricao), distanciaKm: r.distancia_km == null ? null : Number(r.distancia_km), tempoMin: r.tempo_min == null ? null : Number(r.tempo_min), link: (r.link as string) ?? null, midiaChave: (r.midia_chave as string) ?? null }));
}

export type Politica = { slug: string; versao: number; titulo: string; conteudo: string; publicadaEm: string | null };
export async function politicaPublicada(slug: string): Promise<Politica | null> {
  const r = await todas(await banco(), "SELECT * FROM politicas_versoes WHERE slug = ? AND status = 'publicada' LIMIT 1", slug);
  const x = r[0];
  return x ? { slug: String(x.slug), versao: Number(x.versao), titulo: String(x.titulo), conteudo: String(x.conteudo), publicadaEm: (x.publicada_em as string) ?? null } : null;
}

export async function politicasPublicadas(): Promise<Politica[]> {
  const rows = await todas(await banco(), "SELECT * FROM politicas_versoes WHERE status = 'publicada' ORDER BY slug");
  return rows.map((x) => ({ slug: String(x.slug), versao: Number(x.versao), titulo: String(x.titulo), conteudo: String(x.conteudo), publicadaEm: (x.publicada_em as string) ?? null }));
}

export const POLITICAS = {
  cancelamento: "Política de cancelamento",
  regras: "Regras da hospedagem",
  pagamento: "Condições de pagamento",
  privacidade: "Política de privacidade",
  termos: "Termos de uso",
  criancas: "Política de crianças",
  animais: "Política de animais",
} as const;

export type Pacote = { id: number; nome: string; tipo: string; inicio: string; fim: string; descricao: string; noitesMin: number | null };
export async function pacotesPublicos(hoje: string): Promise<Pacote[]> {
  const rows = await todas(await banco(), "SELECT * FROM temporadas WHERE ativo = 1 AND publica = 1 AND fim > ? ORDER BY inicio LIMIT 12", hoje);
  return rows.map((r) => ({ id: Number(r.id), nome: String(r.nome), tipo: String(r.tipo), inicio: String(r.inicio), fim: String(r.fim), descricao: String(r.descricao), noitesMin: r.noites_min == null ? null : Number(r.noites_min) }));
}

// Dados públicos do cabeçalho/topo da marca: URL do logo (vazio = sem logo) e das fotos (vazio = foto padrão).
export async function marcaPublica(m: Aparencia["marca"]): Promise<MarcaPublica> {
  const [logo, fotos] = await Promise.all([m.logo ? midiasPorIds([m.logo]) : [], m.fotos.length ? midiasPorIds(m.fotos) : []]);
  const { logo: _l, fotos: _f, ...resto } = m;
  return { ...resto, logoUrl: logo[0] ? urlMidia(logo[0].chave) : "", fotosUrl: fotos.length ? fotos.map((f) => urlMidia(f.chave)) : ["/marca/hero.webp"] };
}
