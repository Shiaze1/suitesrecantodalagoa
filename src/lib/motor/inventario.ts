// Inventário central de noites (ocupacao_noites). TODA operação que ocupa ou libera noites
// passa por aqui: site, painel, reservas externas, trocas de suíte, extensões, iCal e automações.
//
// Garantias:
//  * (suite_id, noite) é chave primária → duas ocupações da mesma noite são impossíveis.
//  * Cada operação é um único db.batch() (transação no D1): ou ocupa TODAS as noites, ou nenhuma.
//  * Bloqueios temporários vencidos são liberados DENTRO do mesmo lote, antes de ocupar —
//    a expiração não depende do agendamento (cron), que é só uma limpeza adicional.
//  * Consultas de disponibilidade ignoram bloqueios vencidos mesmo que ainda não removidos.

import { noitesDoPeriodo } from "../hospedagem/datas.ts";
import { agoraISO, todas, type BD, type Instrucao } from "./bd.ts";

export type Unidade = { suiteId: number };

// Instruções que liberam bloqueios temporários vencidos (sempre no início de um lote que ocupa noites).
export function liberarVencidas(agora: string): Instrucao[] {
  return [
    [
      `UPDATE reservas SET status_reserva = 'expirada', atualizada_em = ?
       WHERE status_reserva = 'pendente' AND expira_em IS NOT NULL AND expira_em <= ?`,
      agora, agora,
    ],
    ["DELETE FROM ocupacao_noites WHERE expira_em IS NOT NULL AND expira_em <= ?", agora],
  ];
}

// Ocupa as noites de uma reserva (referenciada pelo código, para funcionar no mesmo lote do INSERT).
export function ocuparParaReserva(codigo: string, suiteIds: number[], checkin: string, checkout: string, origem: string, expiraEm: string | null, agora: string): Instrucao[] {
  const noites = noitesDoPeriodo(checkin, checkout);
  return suiteIds.flatMap((suiteId) =>
    noites.map((noite): Instrucao => [
      // INSERT … SELECT: se a reserva foi cancelada por outra requisição no meio do caminho,
      // nenhuma noite é ocupada (evita noites "órfãs" presas a uma reserva cancelada).
      `INSERT INTO ocupacao_noites (suite_id, noite, reserva_id, origem, expira_em, criado_em)
       SELECT ?, ?, id, ?, ?, ? FROM reservas WHERE codigo = ? AND status_reserva <> 'cancelada'`,
      suiteId, noite, origem, expiraEm, agora, codigo,
    ]),
  );
}

export function ocuparParaBloqueio(token: string, suiteId: number, inicio: string, fim: string, origem: string, agora: string): Instrucao[] {
  return noitesDoPeriodo(inicio, fim).map((noite): Instrucao => [
    `INSERT INTO ocupacao_noites (suite_id, noite, bloqueio_id, origem, expira_em, criado_em)
     VALUES (?, ?, (SELECT id FROM bloqueios WHERE token = ?), ?, NULL, ?)`,
    suiteId, noite, token, origem, agora,
  ]);
}

export type Ocupacao = { suite_id: number; noite: string; reserva_id: number | null; bloqueio_id: number | null; origem: string; expira_em: string | null };

// Noites ocupadas (válidas) num período para um conjunto de suítes (ou todas).
export async function ocupacoesNoPeriodo(db: BD, inicio: string, fim: string, suiteIds?: number[], agora = agoraISO()) {
  const filtro = suiteIds?.length ? `AND suite_id IN (${suiteIds.map(() => "?").join(",")})` : "";
  return todas<Ocupacao>(
    db,
    `SELECT suite_id, noite, reserva_id, bloqueio_id, origem, expira_em FROM ocupacao_noites
     WHERE noite >= ? AND noite < ? AND (expira_em IS NULL OR expira_em > ?) ${filtro}`,
    inicio, fim, agora, ...(suiteIds ?? []),
  );
}

// Suítes totalmente livres no período [checkin, checkout).
export async function suitesLivres(db: BD, suiteIds: number[], checkin: string, checkout: string, agora = agoraISO(), ignorarReservaId?: number) {
  if (!suiteIds.length) return [];
  const ocupadas = new Set(
    (await ocupacoesNoPeriodo(db, checkin, checkout, suiteIds, agora))
      .filter((o) => ignorarReservaId == null || o.reserva_id !== ignorarReservaId)
      .map((o) => o.suite_id),
  );
  return suiteIds.filter((id) => !ocupadas.has(id));
}
