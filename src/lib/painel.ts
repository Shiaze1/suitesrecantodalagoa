import "server-only";
import { banco, obterConfigReservas, obterConfigSite } from "./db";
import { remetente } from "./email";
import { ambiente } from "./env";
import { hojeNoFuso, somarDias } from "./hospedagem/datas";
import { agoraISO, todas, uma } from "./motor/bd";
import { pendenciasPagamento } from "./pagamento";

export type Pendencia = { texto: string; href: string; grave?: boolean };

// Itens que impedem ou prejudicam a operação real (assistente de configuração e painel).
export async function pendenciasConfiguracao(): Promise<Pendencia[]> {
  const db = await banco();
  const [cfg, site, pag, rem, amb] = await Promise.all([obterConfigReservas(), obterConfigSite(), pendenciasPagamento(), remetente(), ambiente()]);
  const n = async (sql: string) => (await uma<{ n: number }>(db, sql))?.n ?? 0;
  const p: Pendencia[] = [];
  if (!site.whatsapp && !site.telefone && !site.email) p.push({ texto: "Cadastrar canais de contato (WhatsApp, telefone ou e-mail).", href: "/admin/site" });
  if (!site.endereco || !site.cidade) p.push({ texto: "Informar endereço e cidade do estabelecimento.", href: "/admin/site" });
  if (!(await n("SELECT COUNT(*) AS n FROM suites WHERE arquivada_em IS NULL"))) p.push({ texto: "Cadastrar as suítes reais (nenhuma suíte cadastrada).", href: "/admin/suites", grave: true });
  else if (!(await n("SELECT COUNT(*) AS n FROM suites WHERE publica = 1 AND arquivada_em IS NULL"))) p.push({ texto: "Nenhuma suíte está publicada no site.", href: "/admin/suites" });
  if (await n("SELECT COUNT(*) AS n FROM suites WHERE arquivada_em IS NULL AND preco_base = 0")) p.push({ texto: "Há suítes sem preço base definido.", href: "/admin/suites", grave: true });
  if (!cfg.horaCheckin || !cfg.horaCheckout) p.push({ texto: "Definir horários oficiais de entrada e saída.", href: "/admin/configuracoes" });
  for (const slug of ["cancelamento", "privacidade", "termos", "regras"]) {
    if (!(await n(`SELECT COUNT(*) AS n FROM politicas_versoes WHERE slug = '${slug}' AND status = 'publicada'`))) p.push({ texto: `Publicar a política "${slug}".`, href: "/admin/politicas", grave: slug === "cancelamento" });
  }
  for (const x of pag) p.push({ texto: x, href: "/admin/integracoes", grave: amb === "producao" });
  if (!rem.configurado) p.push({ texto: "Configurar o envio de e-mails (Resend) para vouchers e lembretes.", href: "/admin/integracoes" });
  if (!(await n("SELECT COUNT(*) AS n FROM midias"))) p.push({ texto: "Enviar fotos reais das suítes e do espaço.", href: "/admin/midias" });
  if (!cfg.vendasAbertas) p.push({ texto: "Reservas online ainda fechadas (abrir quando tudo estiver pronto).", href: "/admin/configuracoes" });
  if (!site.publicado) p.push({ texto: "Site em modo prévia (não indexado). Publicar quando aprovado.", href: "/admin/site" });
  return p;
}

export async function resumoDoDia() {
  const db = await banco();
  const cfg = await obterConfigReservas();
  const hoje = hojeNoFuso(cfg.fuso);
  const agora = agoraISO();
  const linha = `SELECT r.id, r.codigo, r.checkin, r.checkout, r.status_reserva, r.status_pagamento, r.status_estadia, r.total, r.valor_pago, r.adultos, r.criancas, h.nome,
    (SELECT GROUP_CONCAT(s.nome, ', ') FROM reservas_unidades u JOIN suites s ON s.id = u.suite_id WHERE u.reserva_id = r.id) AS suites
    FROM reservas r JOIN hospedes h ON h.id = r.hospede_id`;
  type Linha = { id: number; codigo: string; checkin: string; checkout: string; status_reserva: string; status_pagamento: string; status_estadia: string; total: number; valor_pago: number; adultos: number; criancas: number; nome: string; suites: string };
  const [chegadas, saidas, hospedados, pendentes, suites, ocupadasHoje, divergencias, conflitosIcal, limpeza, manut, mes] = await Promise.all([
    todas<Linha>(db, `${linha} WHERE r.status_reserva = 'confirmada' AND r.checkin = ? AND r.status_estadia = 'aguardando' ORDER BY h.nome`, hoje),
    todas<Linha>(db, `${linha} WHERE r.status_reserva = 'confirmada' AND r.checkout = ? AND r.status_estadia = 'hospedado' ORDER BY h.nome`, hoje),
    uma<{ n: number }>(db, "SELECT COUNT(*) AS n FROM reservas WHERE status_estadia = 'hospedado'"),
    todas<Linha>(db, `${linha} WHERE r.status_reserva = 'pendente' AND r.expira_em > ? ORDER BY r.expira_em`, agora),
    uma<{ n: number }>(db, "SELECT COUNT(*) AS n FROM suites WHERE vendavel = 1 AND arquivada_em IS NULL"),
    uma<{ n: number }>(db, "SELECT COUNT(*) AS n FROM ocupacao_noites WHERE noite = ? AND reserva_id IS NOT NULL AND (expira_em IS NULL OR expira_em > ?)", hoje, agora),
    todas<{ codigo: string; divergencia: string }>(db, "SELECT codigo, divergencia FROM reservas WHERE divergencia IS NOT NULL ORDER BY atualizada_em DESC LIMIT 20"),
    todas<{ canal_id: string; inicio: string; fim: string; conflito: string }>(db, "SELECT canal_id, inicio, fim, conflito FROM ical_eventos WHERE conflito IS NOT NULL AND fim > ? LIMIT 20", hoje),
    todas<{ nome: string; status_operacional: string; chegada: number }>(db, `SELECT s.nome, s.status_operacional, EXISTS(SELECT 1 FROM reservas_unidades u JOIN reservas r ON r.id = u.reserva_id WHERE u.suite_id = s.id AND r.checkin = ? AND r.status_reserva = 'confirmada') AS chegada
      FROM suites s WHERE s.arquivada_em IS NULL AND s.status_operacional IN ('aguardando_limpeza','em_limpeza','inspecao') ORDER BY chegada DESC, s.ordem`, hoje),
    uma<{ n: number }>(db, "SELECT COUNT(*) AS n FROM manutencoes WHERE status IN ('aberta','em_andamento')"),
    uma<{ v: number }>(db, "SELECT COALESCE(SUM(valor_recebido),0) AS v FROM pagamentos WHERE pago_em >= ? AND valor_recebido > 0", `${hoje.slice(0, 7)}-01T03:00:00.000Z`),
  ]);
  return {
    hoje, chegadas, saidas, hospedados: hospedados?.n ?? 0, pendentes, suites: suites?.n ?? 0, ocupadasHoje: ocupadasHoje?.n ?? 0,
    divergencias, conflitosIcal, limpeza, manutencoesAbertas: manut?.n ?? 0, recebidoMes: mes?.v ?? 0, amanha: somarDias(hoje, 1),
  };
}

// Mapa do calendário: para cada suíte e noite, quem ocupa.
export type CelulaCalendario = { tipo: "reserva" | "bloqueio"; id: number; codigo?: string; nome?: string; status?: string; estadia?: string; pagamento?: string; bloqueio?: string; inicio: boolean; temporario: boolean; canal?: string };

export async function mapaCalendario(inicio: string, fim: string) {
  const db = await banco();
  const agora = agoraISO();
  const linhas = await todas<{ suite_id: number; noite: string; reserva_id: number | null; bloqueio_id: number | null; expira_em: string | null; codigo: string | null; nome: string | null; status_reserva: string | null; status_estadia: string | null; status_pagamento: string | null; checkin: string | null; canal_id: string | null; b_tipo: string | null; b_inicio: string | null; b_motivo: string | null }>(
    db,
    `SELECT o.suite_id, o.noite, o.reserva_id, o.bloqueio_id, o.expira_em, r.codigo, h.nome, r.status_reserva, r.status_estadia, r.status_pagamento, r.checkin, r.canal_id,
            b.tipo AS b_tipo, b.inicio AS b_inicio, b.motivo AS b_motivo
     FROM ocupacao_noites o LEFT JOIN reservas r ON r.id = o.reserva_id LEFT JOIN hospedes h ON h.id = r.hospede_id LEFT JOIN bloqueios b ON b.id = o.bloqueio_id
     WHERE o.noite >= ? AND o.noite < ? AND (o.expira_em IS NULL OR o.expira_em > ?)`,
    inicio, fim, agora,
  );
  const mapa = new Map<string, CelulaCalendario>();
  for (const l of linhas) {
    mapa.set(`${l.suite_id}:${l.noite}`, l.reserva_id
      ? { tipo: "reserva", id: l.reserva_id, codigo: l.codigo!, nome: l.nome!, status: l.status_reserva!, estadia: l.status_estadia!, pagamento: l.status_pagamento!, inicio: l.checkin === l.noite || l.noite === inicio, temporario: !!l.expira_em, canal: l.canal_id! }
      : { tipo: "bloqueio", id: l.bloqueio_id!, bloqueio: l.b_tipo!, nome: l.b_motivo || l.b_tipo!, inicio: l.b_inicio === l.noite || l.noite === inicio, temporario: false });
  }
  return mapa;
}
