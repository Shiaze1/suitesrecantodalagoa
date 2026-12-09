// Bloqueios administrativos (manual, manutenção, interdição, uso próprio, importação externa).
// Usam o MESMO inventário de noites das reservas: um bloqueio nunca se sobrepõe a uma reserva
// ativa. Em conflito, nada é gravado e as reservas afetadas são devolvidas para resolução.

import { dataValida } from "../hospedagem/datas.ts";
import { agoraISO, eConflitoDeOcupacao, gerarToken, lote, todas, uma, type BD } from "./bd.ts";
import { liberarVencidas, ocuparParaBloqueio } from "./inventario.ts";

export type TipoBloqueio = "manual" | "manutencao" | "interdicao" | "uso_proprio" | "externo";

export type Conflito = { tipo: "reserva" | "bloqueio"; id: number; codigo?: string; hospede?: string; noite: string };

export async function conflitosNoPeriodo(db: BD, suiteId: number, inicio: string, fim: string, agora = agoraISO()): Promise<Conflito[]> {
  const rows = await todas<{ noite: string; reserva_id: number | null; bloqueio_id: number | null; codigo: string | null; nome: string | null }>(
    db,
    `SELECT o.noite, o.reserva_id, o.bloqueio_id, r.codigo, h.nome FROM ocupacao_noites o
     LEFT JOIN reservas r ON r.id = o.reserva_id LEFT JOIN hospedes h ON h.id = r.hospede_id
     WHERE o.suite_id = ? AND o.noite >= ? AND o.noite < ? AND (o.expira_em IS NULL OR o.expira_em > ?) ORDER BY o.noite`,
    suiteId, inicio, fim, agora,
  );
  return rows.map((r) => (r.reserva_id ? { tipo: "reserva", id: r.reserva_id, codigo: r.codigo ?? undefined, hospede: r.nome ?? undefined, noite: r.noite } : { tipo: "bloqueio", id: r.bloqueio_id!, noite: r.noite }));
}

export type ResultadoBloqueio = { ok: true; id: number } | { ok: false; mensagem: string; conflitos: Conflito[] };

export async function criarBloqueio(
  db: BD,
  b: { suiteId: number; inicio: string; fim: string; tipo: TipoBloqueio; motivo: string; por: string; origemExterna?: string | null; agora?: Date },
): Promise<ResultadoBloqueio> {
  if (!dataValida(b.inicio) || !dataValida(b.fim) || b.fim <= b.inicio) return { ok: false, mensagem: "Período inválido (a data final é exclusiva e deve ser posterior à inicial).", conflitos: [] };
  const agora = agoraISO(b.agora);
  const token = gerarToken(12);
  try {
    await lote(db, [
      ...liberarVencidas(agora),
      [
        "INSERT INTO bloqueios (token, suite_id, inicio, fim, tipo, motivo, origem_externa, criado_por, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        token, b.suiteId, b.inicio, b.fim, b.tipo, b.motivo, b.origemExterna ?? null, b.por, agora,
      ],
      ...ocuparParaBloqueio(token, b.suiteId, b.inicio, b.fim, b.tipo === "externo" ? "externo" : "bloqueio", agora),
    ]);
    const r = await uma<{ id: number }>(db, "SELECT id FROM bloqueios WHERE token = ?", token);
    return { ok: true, id: r!.id };
  } catch (e) {
    if (eConflitoDeOcupacao(e)) {
      return { ok: false, mensagem: "Há reservas ou bloqueios ativos neste período. Resolva os conflitos (troque a unidade ou altere as datas) antes de bloquear.", conflitos: await conflitosNoPeriodo(db, b.suiteId, b.inicio, b.fim, agora) };
    }
    throw e;
  }
}

export async function removerBloqueio(db: BD, id: number, agoraD?: Date) {
  const agora = agoraISO(agoraD);
  const res = await lote(db, [
    ["DELETE FROM ocupacao_noites WHERE bloqueio_id = ?", id],
    ["UPDATE bloqueios SET removido_em = ? WHERE id = ? AND removido_em IS NULL", agora, id],
  ]);
  return (res[1]?.meta.changes ?? 0) > 0;
}

export type Bloqueio = { id: number; suiteId: number; suiteNumero: string; suiteNome: string; inicio: string; fim: string; tipo: TipoBloqueio; motivo: string; criadoPor: string | null; criadoEm: string; origemExterna: string | null };

export async function listarBloqueios(db: BD, f: { de?: string; ate?: string; suiteId?: number } = {}) {
  const rows = await todas(
    db,
    `SELECT b.*, s.numero, s.nome FROM bloqueios b JOIN suites s ON s.id = b.suite_id
     WHERE b.removido_em IS NULL ${f.de ? "AND b.fim > ?" : ""} ${f.ate ? "AND b.inicio < ?" : ""} ${f.suiteId ? "AND b.suite_id = ?" : ""}
     ORDER BY b.inicio LIMIT 500`,
    ...[f.de, f.ate, f.suiteId].filter((x) => x != null) as (string | number)[],
  );
  return rows.map((r): Bloqueio => ({
    id: Number(r.id), suiteId: Number(r.suite_id), suiteNumero: String(r.numero), suiteNome: String(r.nome), inicio: String(r.inicio), fim: String(r.fim),
    tipo: r.tipo as TipoBloqueio, motivo: String(r.motivo), criadoPor: (r.criado_por as string) ?? null, criadoEm: String(r.criado_em), origemExterna: (r.origem_externa as string) ?? null,
  }));
}
