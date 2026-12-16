import type { Metadata } from "next";
import Link from "next/link";
import { NavAdmin } from "@/components/admin/nav-admin";
import { exigirPermissao } from "@/lib/auth";
import { ambiente } from "@/lib/env";
import { papeis } from "@/lib/permissoes";
import { CSS_PAINEL } from "@/lib/tema-painel";
import { sair } from "../actions";

export const metadata: Metadata = { title: { default: "Painel", template: "%s · Painel Suítes Recanto da Lagoa" }, robots: { index: false, follow: false } };

export default async function LayoutPainel({ children }: LayoutProps<"/admin">) {
  const u = await exigirPermissao("painel");
  const amb = await ambiente();
  return (
    <div className="min-h-svh">
      <style dangerouslySetInnerHTML={{ __html: CSS_PAINEL }} />
      {amb !== "producao" && <div className="bg-amber-400 px-4 py-1 text-center text-xs font-semibold text-black">Ambiente de {amb === "homologacao" ? "homologação" : "desenvolvimento"} — dados e pagamentos de teste</div>}
      <header className="border-b border-borda bg-superficie">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-3">
          <Link href="/admin" className="font-semibold">Suítes Recanto da Lagoa · Painel</Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-suave sm:inline">{u.nome} · {papeis[u.papel].nome}</span>
            <Link href="/" target="_blank" className="link">Ver site</Link>
            <form action={sair}><button className="botao-contorno !min-h-9 !py-1">Sair</button></form>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-[1600px] gap-6 px-4 py-6 lg:grid-cols-[230px_1fr]">
        <aside className="lg:sticky lg:top-4 lg:max-h-[calc(100svh-2rem)] lg:self-start lg:overflow-y-auto"><NavAdmin permissoes={u.permissoes} /></aside>
        <main id="conteudo" className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
