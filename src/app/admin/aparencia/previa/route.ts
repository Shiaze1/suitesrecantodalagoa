import { NextResponse } from "next/server";
import { usuarioDaSessao } from "@/lib/auth";
import { COOKIE_PREVIA } from "@/lib/dados-site";

// Liga/desliga a prévia do rascunho de aparência para a equipe com permissão "site".
export async function GET(req: Request) {
  const url = new URL(req.url);
  const u = await usuarioDaSessao();
  if (!u?.permissoes.includes("site")) return NextResponse.redirect(new URL("/admin/login", url));
  const sair = url.searchParams.has("sair");
  const res = NextResponse.redirect(new URL(sair ? "/admin/aparencia" : "/", url));
  if (sair) res.cookies.delete(COOKIE_PREVIA);
  else res.cookies.set(COOKIE_PREVIA, "1", { httpOnly: true, sameSite: "lax", secure: url.protocol === "https:", path: "/", maxAge: 2 * 3600 });
  return res;
}
