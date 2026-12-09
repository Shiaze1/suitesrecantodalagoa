// Leitura do catálogo de acomodações e das regras tarifárias a partir do D1.

import { mesclarConfigReservas, type ConfigReservas } from "../hospedagem/config.ts";
import type { Restricao } from "../hospedagem/regras.ts";
import type { CupomTarifa, RegraDesconto, SuiteTarifa, Temporada } from "../hospedagem/tarifas.ts";
import { lerConfigBruta, todas, uma, type BD } from "./bd.ts";

export type Categoria = {
  id: number; nome: string; slug: string; descricaoCurta: string; descricao: string; ordem: number; ativo: boolean; arquivadaEm: string | null;
};

export type StatusOperacional = "limpa" | "aguardando_limpeza" | "em_limpeza" | "inspecao" | "pronta" | "manutencao" | "interditada";

export type Suite = SuiteTarifa & {
  numero: string;
  nome: string;
  slug: string;
  descricaoCurta: string;
  descricao: string;
  capacidadeMax: number;
  adultosMax: number;
  criancasMax: number;
  camas: string;
  areaM2: number | null;
  banheiro: string;
  acessibilidade: string;
  regras: string;
  vista: string;
  localizacaoInterna: string;
  noitesMin: number;
  noitesMax: number;
  checkinHora: string | null;
  checkoutHora: string | null;
  statusOperacional: StatusOperacional;
  vendavel: boolean;
  publica: boolean;
  reservaDireta: boolean;
  destaque: boolean;
  ordem: number;
  capaMidiaId: number | null;
  arquivadaEm: string | null;
};

const num = (v: unknown) => (v == null ? null : Number(v));

export function mapearSuite(r: Record<string, unknown>, semana: Partial<Record<number, number>> = {}): Suite {
  return {
    id: Number(r.id),
    categoriaId: Number(r.categoria_id),
    numero: String(r.numero),
    nome: String(r.nome),
    slug: String(r.slug),
    descricaoCurta: String(r.descricao_curta ?? ""),
    descricao: String(r.descricao ?? ""),
    capacidadeMax: Number(r.capacidade_max),
    adultosMax: Number(r.adultos_max),
    criancasMax: Number(r.criancas_max),
    hospedesInclusos: Number(r.hospedes_inclusos),
    camas: String(r.camas ?? ""),
    areaM2: num(r.area_m2),
    banheiro: String(r.banheiro ?? ""),
    acessibilidade: String(r.acessibilidade ?? ""),
    regras: String(r.regras ?? ""),
    vista: String(r.vista ?? ""),
    localizacaoInterna: String(r.localizacao_interna ?? ""),
    precoBase: Number(r.preco_base),
    precoHospedeAdicional: Number(r.preco_hospede_adicional),
    precoCrianca: Number(r.preco_crianca),
    noitesMin: Number(r.noites_min),
    noitesMax: Number(r.noites_max),
    checkinHora: (r.checkin_hora as string | null) ?? null,
    checkoutHora: (r.checkout_hora as string | null) ?? null,
    statusOperacional: r.status_operacional as StatusOperacional,
    vendavel: !!r.vendavel,
    publica: !!r.publica,
    reservaDireta: !!r.reserva_direta,
    destaque: !!r.destaque,
    ordem: Number(r.ordem),
    capaMidiaId: num(r.capa_midia_id),
    arquivadaEm: (r.arquivada_em as string | null) ?? null,
    precosSemana: semana,
  };
}

export async function listarCategorias(db: BD, incluirArquivadas = false): Promise<Categoria[]> {
  const rows = await todas(db, `SELECT * FROM categorias_suites ${incluirArquivadas ? "" : "WHERE arquivada_em IS NULL"} ORDER BY ordem, nome`);
  return rows.map((r) => ({
    id: Number(r.id), nome: String(r.nome), slug: String(r.slug), descricaoCurta: String(r.descricao_curta), descricao: String(r.descricao),
    ordem: Number(r.ordem), ativo: !!r.ativo, arquivadaEm: (r.arquivada_em as string | null) ?? null,
  }));
}

export async function listarSuites(db: BD, filtro: { publicas?: boolean; incluirArquivadas?: boolean; ids?: number[] } = {}): Promise<Suite[]> {
  const onde: string[] = [];
  const args: (string | number)[] = [];
  if (!filtro.incluirArquivadas) onde.push("s.arquivada_em IS NULL");
  if (filtro.publicas) onde.push("s.publica = 1 AND c.ativo = 1 AND c.arquivada_em IS NULL");
  if (filtro.ids?.length) {
    onde.push(`s.id IN (${filtro.ids.map(() => "?").join(",")})`);
    args.push(...filtro.ids);
  }
  const rows = await todas(
    db,
    `SELECT s.* FROM suites s JOIN categorias_suites c ON c.id = s.categoria_id ${onde.length ? "WHERE " + onde.join(" AND ") : ""} ORDER BY s.ordem, s.numero`,
    ...args,
  );
  if (!rows.length) return [];
  const semana = await todas<{ suite_id: number; dia_semana: number; preco: number }>(db, "SELECT suite_id, dia_semana, preco FROM tarifas_semana");
  const porSuite = new Map<number, Partial<Record<number, number>>>();
  for (const s of semana) {
    const m = porSuite.get(s.suite_id) ?? {};
    m[s.dia_semana] = s.preco;
    porSuite.set(s.suite_id, m);
  }
  return rows.map((r) => mapearSuite(r, porSuite.get(Number(r.id)) ?? {}));
}

export async function suitePorSlug(db: BD, slug: string) {
  const r = await uma<{ id: number }>(db, "SELECT id FROM suites WHERE slug = ? AND arquivada_em IS NULL", slug);
  if (!r) return undefined;
  return (await listarSuites(db, { ids: [r.id] }))[0];
}

export async function temporadasNoPeriodo(db: BD, inicio: string, fim: string): Promise<Temporada[]> {
  const rows = await todas(db, "SELECT * FROM temporadas WHERE ativo = 1 AND inicio < ? AND fim > ?", fim, inicio);
  return rows.map(mapearTemporada);
}

export function mapearTemporada(r: Record<string, unknown>): Temporada {
  return {
    id: Number(r.id),
    nome: String(r.nome),
    tipo: String(r.tipo),
    inicio: String(r.inicio),
    fim: String(r.fim),
    prioridade: Number(r.prioridade),
    modo: r.modo === "percentual" ? "percentual" : "fixo",
    valor: Number(r.valor),
    precosSemana: r.precos_semana ? (JSON.parse(String(r.precos_semana)) as Partial<Record<number, number>>) : null,
    categoriaId: num(r.categoria_id),
    suiteId: num(r.suite_id),
    noitesMin: num(r.noites_min),
    noitesMax: num(r.noites_max),
  };
}

export async function tarifasManuais(db: BD, suiteIds: number[], inicio: string, fim: string) {
  if (!suiteIds.length) return new Map<number, Record<string, number>>();
  const rows = await todas<{ suite_id: number; noite: string; preco: number }>(
    db,
    `SELECT suite_id, noite, preco FROM tarifas_diarias WHERE noite >= ? AND noite < ? AND suite_id IN (${suiteIds.map(() => "?").join(",")})`,
    inicio, fim, ...suiteIds,
  );
  const m = new Map<number, Record<string, number>>();
  for (const r of rows) {
    const x = m.get(r.suite_id) ?? {};
    x[r.noite] = r.preco;
    m.set(r.suite_id, x);
  }
  return m;
}

export async function restricoesNoPeriodo(db: BD, inicio: string, fimInclusivo: string): Promise<Restricao[]> {
  const rows = await todas(db, "SELECT * FROM restricoes_datas WHERE data >= ? AND data <= ?", inicio, fimInclusivo);
  return rows.map((r) => ({
    data: String(r.data), suiteId: num(r.suite_id), fechadoVenda: !!r.fechado_venda, fechadoChegada: !!r.fechado_chegada, fechadoSaida: !!r.fechado_saida, noitesMin: num(r.noites_min),
  }));
}

export async function regrasDesconto(db: BD): Promise<RegraDesconto[]> {
  const rows = await todas(db, "SELECT * FROM regras_desconto WHERE ativo = 1");
  return rows.map((r) => ({ id: Number(r.id), nome: String(r.nome), tipo: r.tipo as RegraDesconto["tipo"], parametro: Number(r.parametro), percentualBps: Number(r.percentual_bps), acumulavel: !!r.acumulavel }));
}

export async function lerConfigReservas(db: BD): Promise<ConfigReservas> {
  return mesclarConfigReservas(await lerConfigBruta<Partial<ConfigReservas>>(db, "reservas"));
}

export type Cupom = CupomTarifa & {
  limiteUsos: number | null; limitePorHospede: number | null; compraDe: string | null; compraAte: string | null; estadiaDe: string | null; estadiaAte: string | null;
  categorias: number[]; suites: number[]; valorMinimo: number; noitesMin: number; ativo: boolean; descricao: string;
};

export function mapearCupom(r: Record<string, unknown>): Cupom {
  return {
    codigo: String(r.codigo), tipo: r.tipo === "fixo" ? "fixo" : "percentual", valor: Number(r.valor), acumulavel: !!r.acumulavel,
    limiteUsos: num(r.limite_usos), limitePorHospede: num(r.limite_por_hospede),
    compraDe: (r.compra_de as string) ?? null, compraAte: (r.compra_ate as string) ?? null, estadiaDe: (r.estadia_de as string) ?? null, estadiaAte: (r.estadia_ate as string) ?? null,
    categorias: JSON.parse(String(r.categorias ?? "[]")), suites: JSON.parse(String(r.suites ?? "[]")),
    valorMinimo: Number(r.valor_minimo), noitesMin: Number(r.noites_min), ativo: !!r.ativo, descricao: String(r.descricao ?? ""),
  };
}

export const normalizarCupom = (c: string) => c.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 30);

// Cupom válido para esta compra, ou o motivo de não valer.
export async function validarCupom(
  db: BD,
  codigo: string,
  ctx: { hoje: string; checkin: string; checkout: string; noites: number; subtotal: number; suites: { id: number; categoriaId: number }[]; email?: string | null },
): Promise<{ cupom: Cupom } | { erro: string }> {
  const r = await uma(db, "SELECT * FROM cupons WHERE codigo = ?", normalizarCupom(codigo));
  if (!r) return { erro: "Cupom não encontrado." };
  const c = mapearCupom(r);
  if (!c.ativo) return { erro: "Este cupom não está ativo." };
  if (c.compraDe && ctx.hoje < c.compraDe) return { erro: "Este cupom ainda não começou a valer." };
  if (c.compraAte && ctx.hoje > c.compraAte) return { erro: "Este cupom expirou." };
  if (c.estadiaDe && ctx.checkin < c.estadiaDe) return { erro: "Este cupom não vale para as datas escolhidas." };
  if (c.estadiaAte && ctx.checkout > c.estadiaAte) return { erro: "Este cupom não vale para as datas escolhidas." };
  if (ctx.noites < c.noitesMin) return { erro: `Este cupom exige no mínimo ${c.noitesMin} noite(s).` };
  if (ctx.subtotal < c.valorMinimo) return { erro: "O valor da hospedagem não atinge o mínimo deste cupom." };
  if (c.suites.length && !ctx.suites.every((s) => c.suites.includes(s.id))) return { erro: "Este cupom não vale para a acomodação escolhida." };
  if (c.categorias.length && !ctx.suites.every((s) => c.categorias.includes(s.categoriaId))) return { erro: "Este cupom não vale para a acomodação escolhida." };
  const vivos = `r.status_reserva IN ('confirmada','provisoria') OR (r.status_reserva = 'pendente' AND r.expira_em > ?)`;
  if (c.limiteUsos != null) {
    const u = await uma<{ n: number }>(db, `SELECT COUNT(*) AS n FROM usos_cupons u JOIN reservas r ON r.id = u.reserva_id WHERE u.codigo = ? AND (${vivos})`, c.codigo, new Date().toISOString());
    if ((u?.n ?? 0) >= c.limiteUsos) return { erro: "Este cupom atingiu o limite de utilizações." };
  }
  if (c.limitePorHospede != null && ctx.email) {
    const u = await uma<{ n: number }>(
      db,
      `SELECT COUNT(*) AS n FROM usos_cupons u JOIN reservas r ON r.id = u.reserva_id JOIN hospedes h ON h.id = u.hospede_id
       WHERE u.codigo = ? AND lower(h.email) = lower(?) AND (${vivos})`,
      c.codigo, ctx.email, new Date().toISOString(),
    );
    if ((u?.n ?? 0) >= c.limitePorHospede) return { erro: "Você já utilizou este cupom o número máximo de vezes." };
  }
  return { cupom: c };
}
