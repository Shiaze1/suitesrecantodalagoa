import { auditar } from "@/lib/auditoria";
import { usuarioDaSessao } from "@/lib/auth";
import { banco, todas, uma } from "@/lib/db";

// Exportação dos dados do titular (LGPD, art. 18). Só para quem pode ver dados pessoais.
export async function GET(_req: Request, ctx: RouteContext<"/admin/hospedes/[id]/exportar">) {
  const u = await usuarioDaSessao();
  if (!u || !u.permissoes.includes("hospedes.dados")) return new Response("Proibido.", { status: 403 });
  const id = Number((await ctx.params).id);
  const db = await banco();
  const hospede = await uma(db, "SELECT nome, email, telefone, whatsapp, documento_tipo, documento, nacionalidade, preferencias, consentimento_marketing, consentimento_em, criado_em FROM hospedes WHERE id = ?", id);
  if (!hospede) return new Response("Não encontrado.", { status: 404 });
  const reservas = await todas(db, "SELECT codigo, checkin, checkout, status_reserva, status_pagamento, total, valor_pago, observacoes_cliente, criada_em FROM reservas WHERE hospede_id = ?", id);
  await auditar({ tipo: "usuario", id: u.id, nome: u.nome }, "hospede.exportar", `hospede ${id}`);
  return new Response(JSON.stringify({ geradoEm: new Date().toISOString(), hospede, reservas }, null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="dados-hospede-${id}.json"`, "cache-control": "no-store" },
  });
}
