import "server-only";
import { linkReserva } from "./acesso-reserva";
import { banco, obterConfigReservas, obterConfigSite } from "./db";
import { remetente } from "./email";
import { formatarPreco } from "./format";
import { HORA_CHECKIN_FALLBACK, HORA_CHECKOUT_FALLBACK } from "./hospedagem/config";
import { formatarDataLonga } from "./hospedagem/datas";
import { aplicarModelo, corpoParaHtml, MODELOS_PADRAO, type Modelo, type TipoModelo, type Variavel } from "./modelos-mensagem";
import { agoraISO, executar, lerConfigBruta, uma } from "./motor/bd";
import { buscarReserva, type Reserva } from "./motor/reservas";

export async function lerModelos(): Promise<Record<TipoModelo, Modelo>> {
  return { ...MODELOS_PADRAO, ...((await lerConfigBruta<Partial<Record<TipoModelo, Modelo>>>(await banco(), "modelos_mensagem")) ?? {}) };
}

export async function valoresDaReserva(r: Reserva): Promise<Partial<Record<Variavel, string>>> {
  const [site, cfg] = await Promise.all([obterConfigSite(), obterConfigReservas()]);
  return {
    nome: r.hospede.nome.split(/\s+/)[0],
    nome_completo: r.hospede.nome,
    codigo: r.codigo,
    suite: r.unidades.map((u) => u.nome).join(", "),
    checkin: formatarDataLonga(r.checkin),
    checkout: formatarDataLonga(r.checkout),
    hora_checkin: String(r.condicoes.horaCheckin ?? cfg.horaCheckin ?? HORA_CHECKIN_FALLBACK),
    hora_checkout: String(r.condicoes.horaCheckout ?? cfg.horaCheckout ?? HORA_CHECKOUT_FALLBACK),
    noites: String(r.noites),
    total: formatarPreco(r.total),
    pago: formatarPreco(r.valorPago),
    saldo: formatarPreco(Math.max(0, r.total - r.valorPago)),
    link: await linkReserva(r.codigo),
    endereco: [site.endereco, site.cidade, site.uf].filter(Boolean).join(", ") || "(endereço a confirmar)",
    contato: site.whatsapp || site.telefone || site.email || "",
    estabelecimento: site.nome,
  };
}

// Envio idempotente: a chave única em `notificacoes` garante no máximo um envio por (tipo, reserva, extra).
export async function notificar(tipo: TipoModelo, reservaId: number, extra = ""): Promise<string> {
  const db = await banco();
  const r = await buscarReserva(db, { id: reservaId });
  if (!r) return "reserva não encontrada";
  if (!r.hospede.email) return "hóspede sem e-mail";
  const chave = `${tipo}:${reservaId}${extra ? ":" + extra : ""}`;
  const ja = await uma<{ status: string; tentativas: number }>(db, "SELECT status, tentativas FROM notificacoes WHERE chave = ?", chave);
  if (ja?.status === "enviado" || ja?.status === "ignorado" || (ja && ja.tentativas >= 5)) return `já processada (${ja.status})`;
  const modelos = await lerModelos();
  const m = modelos[tipo];
  let v: Awaited<ReturnType<typeof valoresDaReserva>>;
  try {
    v = await valoresDaReserva(r);
  } catch (e) {
    // Ex.: ENDERECO_SITE ausente em produção. Nunca derruba o fluxo da reserva; fica registrado no log.
    console.error("[notificacoes] não montou a mensagem", chave, e);
    return `falhou: ${e instanceof Error ? e.message : e}`;
  }
  const assunto = aplicarModelo(m.assunto, v).slice(0, 200);
  const texto = aplicarModelo(m.corpo, v);
  const agora = agoraISO();
  if (!ja) await executar(db, "INSERT OR IGNORE INTO notificacoes (chave, tipo, reserva_id, canal, destinatario, assunto, status, criado_em) VALUES (?, ?, ?, 'email', ?, ?, 'pendente', ?)", chave, tipo, reservaId, r.hospede.email, assunto, agora);
  const rem = await remetente();
  if (!rem.configurado) {
    await executar(db, "UPDATE notificacoes SET status = 'falhou', erro = 'E-mail não configurado', tentativas = tentativas + 1 WHERE chave = ?", chave);
    return "e-mail não configurado";
  }
  try {
    const site = await obterConfigSite();
    await rem.enviar({ para: r.hospede.email, assunto, texto, html: corpoParaHtml(texto, "#234B43", site.nome), chave, responderPara: site.email || undefined });
    await executar(db, "UPDATE notificacoes SET status = 'enviado', enviado_em = ?, tentativas = tentativas + 1, erro = NULL WHERE chave = ?", agoraISO(), chave);
    return "enviado";
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await executar(db, "UPDATE notificacoes SET status = 'falhou', erro = ?, tentativas = tentativas + 1 WHERE chave = ?", msg.slice(0, 500), chave);
    console.error("[notificacoes] falha", chave, msg);
    return `falhou: ${msg}`;
  }
}
