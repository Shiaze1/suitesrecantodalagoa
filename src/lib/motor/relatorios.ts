// Indicadores de hotelaria (puros sobre o banco; testáveis com D1 local).
// Noites vendidas = noites de reservas confirmadas (não contam bloqueios, cortesias nem uso próprio).
// Noites disponíveis = suítes vendáveis × dias do período, menos noites bloqueadas (manutenção/interdição/uso próprio).
// ADR = receita de diárias ÷ noites vendidas. RevPAR = receita de diárias ÷ noites disponíveis.

import { diferencaDias } from "../hospedagem/datas.ts";
import { todas, uma, type BD } from "./bd.ts";

export type Indicadores = {
  dias: number; suites: number; noitesPossiveis: number; noitesBloqueadas: number; noitesDisponiveis: number; noitesVendidas: number;
  ocupacao: number; receitaDiarias: number; adr: number; revpar: number; reservas: number; canceladas: number; noShow: number; estadiaMedia: number;
};

export async function indicadores(db: BD, inicio: string, fim: string): Promise<Indicadores> {
  const dias = Math.max(0, diferencaDias(inicio, fim));
  const suites = (await uma<{ n: number }>(db, "SELECT COUNT(*) AS n FROM suites WHERE vendavel = 1 AND arquivada_em IS NULL"))?.n ?? 0;
  const bloq = (await uma<{ n: number }>(db, "SELECT COUNT(*) AS n FROM ocupacao_noites WHERE bloqueio_id IS NOT NULL AND noite >= ? AND noite < ?", inicio, fim))?.n ?? 0;
  const v = await uma<{ noites: number; receita: number }>(
    db,
    `SELECT COUNT(*) AS noites, COALESCE(SUM(d.valor), 0) AS receita FROM reservas_diarias d JOIN reservas r ON r.id = d.reserva_id
     WHERE r.status_reserva = 'confirmada' AND r.tipo = 'normal' AND r.status_estadia <> 'nao_compareceu' AND d.noite >= ? AND d.noite < ?`,
    inicio, fim,
  );
  const c = await uma<{ total: number; canceladas: number; noshow: number; noites: number; confirmadas: number }>(
    db,
    `SELECT COUNT(*) AS total, SUM(status_reserva = 'cancelada') AS canceladas, SUM(status_estadia = 'nao_compareceu') AS noshow,
            SUM(CASE WHEN status_reserva = 'confirmada' THEN noites ELSE 0 END) AS noites, SUM(status_reserva = 'confirmada') AS confirmadas
     FROM reservas WHERE checkin >= ? AND checkin < ? AND status_reserva IN ('confirmada','cancelada')`,
    inicio, fim,
  );
  const possiveis = suites * dias;
  const disponiveis = Math.max(0, possiveis - bloq);
  const vendidas = v?.noites ?? 0;
  const receita = v?.receita ?? 0;
  return {
    dias, suites, noitesPossiveis: possiveis, noitesBloqueadas: bloq, noitesDisponiveis: disponiveis, noitesVendidas: vendidas,
    ocupacao: disponiveis ? vendidas / disponiveis : 0, receitaDiarias: receita, adr: vendidas ? Math.round(receita / vendidas) : 0,
    revpar: disponiveis ? Math.round(receita / disponiveis) : 0, reservas: c?.confirmadas ?? 0, canceladas: c?.canceladas ?? 0, noShow: c?.noshow ?? 0,
    estadiaMedia: c?.confirmadas ? (c.noites ?? 0) / c.confirmadas : 0,
  };
}

export async function receitaPorCanal(db: BD, inicio: string, fim: string) {
  return todas<{ canal: string; reservas: number; total: number }>(
    db,
    `SELECT c.nome AS canal, COUNT(*) AS reservas, SUM(r.total) AS total FROM reservas r JOIN canais_reserva c ON c.id = r.canal_id
     WHERE r.status_reserva = 'confirmada' AND r.checkin >= ? AND r.checkin < ? GROUP BY c.id ORDER BY total DESC`,
    inicio, fim,
  );
}

export async function receitaPorSuite(db: BD, inicio: string, fim: string) {
  return todas<{ suite: string; noites: number; receita: number }>(
    db,
    `SELECT s.nome AS suite, COUNT(*) AS noites, SUM(d.valor) AS receita FROM reservas_diarias d JOIN reservas r ON r.id = d.reserva_id JOIN suites s ON s.id = d.suite_id
     WHERE r.status_reserva = 'confirmada' AND d.noite >= ? AND d.noite < ? GROUP BY s.id ORDER BY s.ordem, s.numero`,
    inicio, fim,
  );
}

// Fluxo de caixa: recebimentos (por data de pagamento) − estornos concluídos − despesas.
export async function caixa(db: BD, inicioISO: string, fimISO: string, inicioData: string, fimData: string) {
  const rec = await todas<{ metodo: string; valor: number }>(db, "SELECT metodo, SUM(valor_recebido) AS valor FROM pagamentos WHERE pago_em >= ? AND pago_em < ? AND valor_recebido > 0 GROUP BY metodo", inicioISO, fimISO);
  const est = (await uma<{ v: number }>(db, "SELECT COALESCE(SUM(valor),0) AS v FROM estornos WHERE status IN ('concluido','manual') AND concluido_em >= ? AND concluido_em < ?", inicioISO, fimISO))?.v ?? 0;
  const desp = await todas<{ categoria: string; valor: number }>(db, "SELECT categoria, SUM(valor) AS valor FROM despesas WHERE cancelada_em IS NULL AND data >= ? AND data < ? GROUP BY categoria", inicioData, fimData);
  const recebido = rec.reduce((t, x) => t + x.valor, 0);
  const despesas = desp.reduce((t, x) => t + x.valor, 0);
  return { porMetodo: rec, recebido, estornos: est, despesas, porCategoria: desp, resultado: recebido - est - despesas };
}

// Saldos a receber de reservas confirmadas (total − pago).
export async function aReceber(db: BD) {
  return todas<{ codigo: string; nome: string; checkin: string; total: number; valor_pago: number }>(
    db,
    `SELECT r.codigo, h.nome, r.checkin, r.total, r.valor_pago FROM reservas r JOIN hospedes h ON h.id = r.hospede_id
     WHERE r.status_reserva = 'confirmada' AND r.total > r.valor_pago AND r.status_estadia IN ('aguardando','hospedado') ORDER BY r.checkin LIMIT 200`,
  );
}
