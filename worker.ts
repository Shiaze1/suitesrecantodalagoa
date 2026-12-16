// Ponto de entrada na Cloudflare: o site (gerado pelo OpenNext) + automações agendadas (cron a cada 15 min).
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore -- arquivo gerado por `opennextjs-cloudflare build` (pode ainda não existir)
import { default as site } from "./.open-next/worker.js";

export default {
  // Com domínio próprio (ENDERECO_SITE), o endereço *.workers.dev redireciona para o domínio.
  // /api/ continua respondendo nos dois endereços (webhook do Mercado Pago já cadastrado).
  async fetch(req, env, ctx) {
    const principal = (env as { ENDERECO_SITE?: string }).ENDERECO_SITE?.trim().replace(/\/+$/, "");
    const url = new URL(req.url);
    // Sem domínio próprio, ENDERECO_SITE é o próprio *.workers.dev: não redireciona (evita laço).
    const hostPrincipal = principal ? new URL(principal).hostname : "";
    if (principal && url.hostname.endsWith(".workers.dev") && url.hostname !== hostPrincipal && !url.pathname.startsWith("/api/")) {
      return Response.redirect(principal + url.pathname + url.search, 301);
    }
    return site.fetch(req, env, ctx);
  },

  // O token existe só durante esta execução (memória do isolate): visitantes não disparam automações.
  async scheduled(evento, env, ctx) {
    const token = crypto.randomUUID();
    const g = globalThis as { __tokenAutomacoes?: string };
    g.__tokenAutomacoes = token;
    try {
      const resp = await site.fetch(
        new Request("https://agendamento.interno/api/automacoes", { method: "POST", headers: { "x-token-automacoes": token, "x-agendado-em": new Date(evento.scheduledTime).toISOString() } }),
        env,
        ctx,
      );
      console.log("[automacoes]", resp.status, (await resp.text()).slice(0, 2000));
    } finally {
      delete g.__tokenAutomacoes;
    }
  },
} satisfies ExportedHandler<CloudflareEnv>;

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore -- arquivo gerado por `opennextjs-cloudflare build` (pode ainda não existir)
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";
