import { auditar } from "@/lib/auditoria";
import { usuarioDaSessao } from "@/lib/auth";
import { midiaBucket } from "@/lib/db";
import { chavePrivadaValida } from "@/lib/midias";

// Documentos privados (comprovantes, vistorias): só para equipe com permissão de dados de hóspedes.
export async function GET(_req: Request, ctx: RouteContext<"/admin/documentos/[...chave]">) {
  const u = await usuarioDaSessao();
  if (!u || !(u.permissoes.includes("hospedes.dados") || u.permissoes.includes("financeiro.ver"))) return new Response("Proibido.", { status: 403 });
  const chave = (await ctx.params).chave.join("/");
  if (!chavePrivadaValida(chave)) return new Response("Não encontrado.", { status: 404 });
  const obj = await (await midiaBucket()).get(chave);
  if (!obj) return new Response("Não encontrado.", { status: 404 });
  await auditar({ tipo: "usuario", id: u.id, nome: u.nome }, "documento.visualizado", chave);
  const h = new Headers();
  obj.writeHttpMetadata(h);
  h.set("cache-control", "private, no-store");
  h.set("x-content-type-options", "nosniff");
  h.set("content-disposition", "inline");
  return new Response(obj.body, { headers: h });
}
