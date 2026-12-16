import "server-only";
import { auditar, SISTEMA } from "./auditoria";
import { banco, obterConfigReservas } from "./db";
import { conciliar } from "./financeiro";
import { agoraNoFuso, somarDias } from "./hospedagem/datas";
import { agoraISO, executar, lote, todas, uma } from "./motor/bd";
import { criarBloqueio, removerBloqueio } from "./motor/bloqueios";
import { lerIcal, urlIcalPermitida } from "./motor/ical";
import { liberarVencidas } from "./motor/inventario";
import { notificar } from "./notificacoes";

// Automações agendadas (cron a cada 15 min, ver wrangler.jsonc → worker.ts → /api/automacoes).
// Cada tarefa roda no máximo uma vez por "janela" (UNIQUE tarefa+janela em automacoes_execucoes):
// reexecuções do cron, ou duas execuções simultâneas, não duplicam e-mails nem efeitos.
// A expiração de bloqueios NÃO depende daqui (é feita dentro de cada operação de ocupação);
// esta rotina é apenas uma limpeza adicional e não pode ser desligada.

async function umaVez(tarefa: string, janela: string, fn: () => Promise<unknown>) {
  const db = await banco();
  const ins = await executar(db, "INSERT OR IGNORE INTO automacoes_execucoes (tarefa, janela, iniciado_em) VALUES (?, ?, ?)", tarefa, janela, agoraISO());
  if (!ins.meta.changes) return "já executada nesta janela";
  try {
    const r = await fn();
    const txt = typeof r === "string" ? r : JSON.stringify(r);
    await executar(db, "UPDATE automacoes_execucoes SET concluido_em = ?, resultado = ? WHERE tarefa = ? AND janela = ?", agoraISO(), txt.slice(0, 1000), tarefa, janela);
    return r;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    // Libera a janela para nova tentativa na próxima execução.
    await executar(db, "DELETE FROM automacoes_execucoes WHERE tarefa = ? AND janela = ?", tarefa, janela);
    console.error("[automacoes]", tarefa, msg);
    return `erro: ${msg}`;
  }
}

export async function expirarBloqueios() {
  const db = await banco();
  const agora = agoraISO();
  const res = await lote(db, liberarVencidas(agora));
  return { reservasExpiradas: res[0]?.meta.changes ?? 0, noitesLiberadas: res[1]?.meta.changes ?? 0 };
}

async function lembretes(tipo: "lembrete_checkin" | "lembrete_checkout" | "avaliacao", sql: string, data: string) {
  const db = await banco();
  const rs = await todas<{ id: number }>(db, sql, data);
  const out: string[] = [];
  for (const r of rs) out.push(`${r.id}: ${await notificar(tipo, r.id)}`);
  return out;
}

// Importa calendários iCal dos canais externos. Eventos viram bloqueios "externo".
// Conflito com reserva existente NUNCA sobrescreve: fica registrado para a equipe resolver.
export async function sincronizarIcal(canalId?: string) {
  const db = await banco();
  const canais = await todas<{ id: string; ical_url: string; ical_suite_id: number }>(
    db, `SELECT id, ical_url, ical_suite_id FROM canais_reserva WHERE ativo = 1 AND ical_url IS NOT NULL AND ical_suite_id IS NOT NULL ${canalId ? "AND id = ?" : ""}`, ...(canalId ? [canalId] : []),
  );
  const cfg = await obterConfigReservas();
  const hoje = agoraNoFuso(cfg.fuso).data;
  const resumo: Record<string, string> = {};
  for (const c of canais) {
    const agora = agoraISO();
    try {
      const url = urlIcalPermitida(c.ical_url);
      if (!url) throw new Error("URL não permitida (use https em domínio público).");
      const resp = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(10_000), headers: { "user-agent": "suites-recanto-da-lagoa-ical/1.0" } });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const tamanho = Number(resp.headers.get("content-length") ?? 0);
      if (tamanho > 1_000_000) throw new Error("Calendário grande demais.");
      const texto = await resp.text();
      if (texto.length > 1_000_000) throw new Error("Calendário grande demais.");
      const eventos = lerIcal(texto).filter((e) => e.fim > hoje && e.inicio < somarDias(hoje, 730));
      let novos = 0, conflitos = 0;
      for (const e of eventos) {
        const ant = await uma<{ inicio: string; fim: string; bloqueio_id: number | null; conflito: string | null }>(db, "SELECT inicio, fim, bloqueio_id, conflito FROM ical_eventos WHERE canal_id = ? AND uid = ?", c.id, e.uid);
        if (ant && ant.inicio === e.inicio && ant.fim === e.fim && (ant.bloqueio_id || ant.conflito)) {
          await executar(db, "UPDATE ical_eventos SET visto_em = ? WHERE canal_id = ? AND uid = ?", agora, c.id, e.uid);
          continue;
        }
        if (ant?.bloqueio_id) await removerBloqueio(db, ant.bloqueio_id);
        const b = await criarBloqueio(db, { suiteId: c.ical_suite_id, inicio: e.inicio, fim: e.fim, tipo: "externo", motivo: `iCal ${c.id}`, por: "ical", origemExterna: `${c.id}:${e.uid}` });
        const conflito = b.ok ? null : b.conflitos.map((x) => (x.codigo ? `reserva ${x.codigo}` : `bloqueio ${x.id}`) + ` em ${x.noite}`).slice(0, 5).join("; ") || b.mensagem;
        if (b.ok) novos++;
        else conflitos++;
        await executar(
          db,
          `INSERT INTO ical_eventos (canal_id, uid, suite_id, inicio, fim, bloqueio_id, conflito, visto_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (canal_id, uid) DO UPDATE SET inicio = excluded.inicio, fim = excluded.fim, bloqueio_id = excluded.bloqueio_id, conflito = excluded.conflito, visto_em = excluded.visto_em`,
          c.id, e.uid, c.ical_suite_id, e.inicio, e.fim, b.ok ? b.id : null, conflito, agora,
        );
        if (conflito) await auditar(SISTEMA, "ical.conflito", `canal ${c.id}`, undefined, { uid: e.uid, inicio: e.inicio, fim: e.fim, conflito });
      }
      // Eventos que sumiram do calendário externo: libera o bloqueio correspondente.
      const sumidos = await todas<{ uid: string; bloqueio_id: number | null }>(db, "SELECT uid, bloqueio_id FROM ical_eventos WHERE canal_id = ? AND visto_em < ? AND fim > ?", c.id, agora, hoje);
      for (const s of sumidos) {
        if (s.bloqueio_id) await removerBloqueio(db, s.bloqueio_id);
        await executar(db, "DELETE FROM ical_eventos WHERE canal_id = ? AND uid = ?", c.id, s.uid);
      }
      await executar(db, "UPDATE canais_reserva SET ical_ultima_sync = ?, ical_erro = NULL WHERE id = ?", agora, c.id);
      resumo[c.id] = `${eventos.length} evento(s), ${novos} novo(s)/alterado(s), ${conflitos} conflito(s), ${sumidos.length} removido(s)`;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await executar(db, "UPDATE canais_reserva SET ical_erro = ? WHERE id = ?", msg.slice(0, 300), c.id);
      resumo[c.id] = `erro: ${msg}`;
    }
  }
  return resumo;
}

export async function executarAutomacoes(agoraD = new Date()) {
  const cfg = await obterConfigReservas();
  const a = cfg.automacoes;
  const { data: hoje, hora } = agoraNoFuso(cfg.fuso, agoraD);
  const h = Number(hora.slice(0, 2));
  const quarto = `${hoje}T${hora.slice(0, 2)}:${String(Math.floor(Number(hora.slice(3)) / 15) * 15).padStart(2, "0")}`;
  const horaJanela = `${hoje}T${hora.slice(0, 2)}`;
  const out: Record<string, unknown> = {};

  out.expiracao = await expirarBloqueios(); // sempre (essencial)
  out.conciliacao = await umaVez("conciliacao", quarto, () => conciliar());

  if (a.lembretePagamento) {
    out.lembretePagamento = await umaVez("lembrete_pagamento", quarto, async () => {
      const db = await banco();
      const limite = new Date(agoraD.getTime() + 15 * 60_000).toISOString();
      const rs = await todas<{ id: number }>(db, "SELECT id FROM reservas WHERE status_reserva = 'pendente' AND expira_em > ? AND expira_em <= ?", agoraD.toISOString(), limite);
      const r: string[] = [];
      for (const x of rs) r.push(`${x.id}: ${await notificar("pagamento_pendente", x.id)}`);
      return r;
    });
  }
  // Lembretes diários a partir das 9h (horário comercial do estabelecimento).
  if (h >= 9) {
    const amanha = somarDias(hoje, 1);
    if (a.lembreteCheckin) out.lembreteCheckin = await umaVez("lembrete_checkin", hoje, () => lembretes("lembrete_checkin", "SELECT id FROM reservas WHERE status_reserva = 'confirmada' AND status_estadia = 'aguardando' AND checkin = ?", amanha));
    if (a.lembreteCheckout) out.lembreteCheckout = await umaVez("lembrete_checkout", hoje, () => lembretes("lembrete_checkout", "SELECT id FROM reservas WHERE status_reserva = 'confirmada' AND status_estadia = 'hospedado' AND checkout = ?", amanha));
    if (a.avaliacao) out.avaliacao = await umaVez("avaliacao", hoje, () => lembretes("avaliacao", "SELECT id FROM reservas WHERE status_estadia = 'finalizada' AND checkout = ?", somarDias(hoje, -1)));
  }
  out.ical = await umaVez("ical", horaJanela, () => sincronizarIcal());
  // Retenção: limpa registros técnicos antigos (limites de tentativa e execuções).
  out.limpeza = await umaVez("retencao", hoje, async () => {
    const db = await banco();
    const corte = new Date(agoraD.getTime() - 90 * 86_400_000).toISOString();
    await executar(db, "DELETE FROM automacoes_execucoes WHERE iniciado_em < ?", corte);
    // Contadores de tentativas vencidos (chaves já são impressões HMAC, nunca IPs em claro).
    await executar(db, "DELETE FROM limites WHERE ate < ?", agoraD.getTime());
    return "ok";
  });
  return out;
}

export async function ultimasExecucoes(limite = 30) {
  return todas<{ tarefa: string; janela: string; iniciado_em: string; concluido_em: string | null; resultado: string | null }>(await banco(), "SELECT tarefa, janela, iniciado_em, concluido_em, resultado FROM automacoes_execucoes ORDER BY id DESC LIMIT ?", limite);
}
