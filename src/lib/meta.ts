import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { cookies, headers } from "next/headers";
import { ipDaRequisicao } from "./auth";
import { banco, obterConfigSite } from "./db";
import { lerEnv } from "./env";
import { agoraISO, executar, sha256, uma } from "./motor/bd";
import { buscarReserva } from "./motor/reservas";

// Meta Pixel + API de Conversões.
// - O ID do Pixel é público (painel → Site, ou a variável META_PIXEL_ID).
// - O token da API de Conversões é SEGREDO: só no servidor, no segredo META_CAPI_TOKEN da Cloudflare.
// - Nada é enviado de quem não aceitou os cookies de medição (cookie srl_cookies=aceito).
// - InitiateCheckout e Purchase vão pelo navegador E pelo servidor com o MESMO event_id: a Meta
//   desduplica e conta uma vez só (o do servidor garante o Purchase do Pix, confirmado por webhook).

export const COOKIE_CONSENTIMENTO = "srl_cookies";
export type EventoServidor = "InitiateCheckout" | "Purchase";

export const idDoEvento = (evento: EventoServidor, codigo: string) => `${evento === "Purchase" ? "purchase" : "ic"}-${codigo}`;

export async function pixelId(): Promise<string> {
  const [s, e] = await Promise.all([obterConfigSite(), lerEnv()]);
  return (s.metaPixelId || e.META_PIXEL_ID || "").replace(/\D/g, "").slice(0, 20);
}

// Executa depois da resposta (Cloudflare waitUntil); fora do worker, aguarda.
export async function emSegundoPlano(p: Promise<unknown>) {
  const seguro = p.catch((e) => console.error("[meta]", e instanceof Error ? e.message : e));
  try {
    getCloudflareContext().ctx.waitUntil(seguro);
  } catch {
    await seguro;
  }
}

// Guarda os identificadores do navegador para a reserva (só com consentimento).
export async function guardarRastreio(reservaId: number) {
  const c = await cookies();
  if (c.get(COOKIE_CONSENTIMENTO)?.value !== "aceito") return false;
  const h = await headers();
  const ip = await ipDaRequisicao();
  await executar(
    await banco(),
    "INSERT OR REPLACE INTO meta_rastreio (reserva_id, fbp, fbc, ip, ua, url, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?)",
    reservaId, c.get("_fbp")?.value?.slice(0, 200) ?? null, c.get("_fbc")?.value?.slice(0, 300) ?? null, ip === "local" ? null : ip.slice(0, 64),
    h.get("user-agent")?.slice(0, 400) ?? null, h.get("referer")?.slice(0, 500) ?? null, agoraISO(),
  );
  return true;
}

const hash = async (v: string | null | undefined) => (v ? [await sha256(v.trim().toLowerCase())] : undefined);
const telefoneE164 = (t: string | null | undefined) => {
  const d = (t ?? "").replace(/\D/g, "");
  if (!d) return null;
  return d.length <= 11 ? `55${d}` : d;
};

// Envia o evento pelo servidor. Idempotente (um envio bem-sucedido por event_id). Nunca lança.
export async function enviarEventoServidor(evento: EventoServidor, reservaId: number): Promise<string> {
  const env = await lerEnv();
  const token = env.META_CAPI_TOKEN?.trim();
  const pixel = await pixelId();
  if (!token || !pixel) return "sem configuração";
  const db = await banco();
  const r = await buscarReserva(db, { id: reservaId });
  if (!r || r.canalId !== "site") return "reserva fora do site";
  if (evento === "Purchase" && (r.statusReserva !== "confirmada" || r.valorPago <= 0)) return "sem pagamento";
  const rastreio = await uma<{ fbp: string | null; fbc: string | null; ip: string | null; ua: string | null; url: string | null }>(db, "SELECT fbp, fbc, ip, ua, url FROM meta_rastreio WHERE reserva_id = ?", reservaId);
  if (!rastreio) return "sem consentimento";
  const eventId = idDoEvento(evento, r.codigo);
  if (await uma(db, "SELECT 1 AS x FROM meta_envios WHERE event_id = ? AND status = 'ok'", eventId)) return "já enviado";

  const [primeiro, ...resto] = (r.hospede.nome ?? "").trim().split(/\s+/);
  const userData = {
    em: await hash(r.hospede.email),
    ph: await hash(telefoneE164(r.hospede.telefone)),
    fn: await hash(primeiro),
    ln: await hash(resto.at(-1)),
    country: await hash("br"),
    external_id: await hash(r.hospede.email),
    client_ip_address: rastreio.ip ?? undefined,
    client_user_agent: rastreio.ua ?? undefined,
    fbp: rastreio.fbp ?? undefined,
    fbc: rastreio.fbc ?? undefined,
  };
  const ids = r.unidades.map((u) => String(u.suiteId));
  const corpo = {
    data: [
      {
        event_name: evento,
        event_time: Math.floor(Date.now() / 1000),
        event_id: eventId,
        action_source: "website",
        event_source_url: rastreio.url ?? undefined,
        user_data: userData,
        custom_data: {
          currency: "BRL",
          value: r.total / 100,
          content_type: "product",
          content_ids: ids,
          contents: ids.map((id) => ({ id, quantity: 1 })),
          num_items: ids.length,
          order_id: r.codigo,
          checkin_date: r.checkin,
          checkout_date: r.checkout,
        },
      },
    ],
    ...(env.META_TEST_EVENT_CODE ? { test_event_code: env.META_TEST_EVENT_CODE } : {}),
  };
  const versao = /^v\d+\.\d+$/.test(env.META_GRAPH_VERSAO ?? "") ? env.META_GRAPH_VERSAO : "v23.0";
  let status = "erro";
  let detalhe = "";
  try {
    const resp = await fetch(`${(env.META_GRAPH_URL || "https://graph.facebook.com").replace(/\/+$/, "")}/${versao}/${pixel}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(8000),
    });
    detalhe = (await resp.text()).slice(0, 500);
    status = resp.ok ? "ok" : "erro";
  } catch (e) {
    detalhe = e instanceof Error ? e.message : String(e);
  }
  await executar(db, "INSERT OR REPLACE INTO meta_envios (event_id, evento, reserva_id, status, detalhe, em) VALUES (?, ?, ?, ?, ?, ?)", eventId, evento, reservaId, status, detalhe, agoraISO());
  // Depois do Purchase, IP e navegador não são mais necessários.
  if (status === "ok" && evento === "Purchase") await executar(db, "DELETE FROM meta_rastreio WHERE reserva_id = ?", reservaId);
  return status;
}
