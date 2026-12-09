import { banco, obterConfigSite } from "@/lib/db";
import { hojeNoFuso, somarDias } from "@/lib/hospedagem/datas";
import { agoraISO, sha256, todas, uma } from "@/lib/motor/bd";
import { agruparNoites, gerarIcal } from "@/lib/motor/ical";

// Exportação iCal de uma suíte por link secreto (revogável no painel). Sem dados pessoais.
export async function GET(_req: Request, ctx: RouteContext<"/api/ical/[token]">) {
  const { token } = await ctx.params;
  const limpo = token.replace(/\.ics$/, "");
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(limpo)) return new Response("Não encontrado.", { status: 404 });
  const db = await banco();
  const link = await uma<{ suite_id: number }>(db, "SELECT suite_id FROM links_ical WHERE token_hash = ? AND revogado_em IS NULL", await sha256(limpo));
  if (!link) return new Response("Não encontrado.", { status: 404 });
  const hoje = hojeNoFuso();
  const agora = agoraISO();
  // Exclui bloqueios importados de iCal (evita "eco" entre calendários) e bloqueios temporários de pagamento.
  const noites = await todas<{ noite: string }>(
    db,
    "SELECT noite FROM ocupacao_noites WHERE suite_id = ? AND noite >= ? AND noite < ? AND expira_em IS NULL AND origem <> 'externo'",
    link.suite_id, somarDias(hoje, -30), somarDias(hoje, 730),
  );
  const site = await obterConfigSite();
  const periodos = agruparNoites(noites.map((n) => n.noite)).map((p) => ({ ...p, uid: `${link.suite_id}-${p.inicio}@suitesrecantodalagoa` }));
  return new Response(gerarIcal(`${site.nome} — suíte ${link.suite_id}`, periodos, agora), {
    headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "private, max-age=300", "x-robots-tag": "noindex" },
  });
}
