"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { Permissao } from "@/lib/permissoes";

type Item = { href: string; rotulo: string; p: Permissao };

export const GRUPOS: { titulo: string; itens: Item[] }[] = [
  { titulo: "Visão geral", itens: [{ href: "/admin", rotulo: "Painel", p: "painel" }, { href: "/admin/primeiros-passos", rotulo: "Primeiros passos", p: "configuracao" }] },
  {
    titulo: "Operação",
    itens: [
      { href: "/admin/calendario", rotulo: "Calendário", p: "reservas.ver" },
      { href: "/admin/reservas", rotulo: "Reservas", p: "reservas.ver" },
      { href: "/admin/recepcao", rotulo: "Recepção", p: "recepcao" },
      { href: "/admin/limpeza", rotulo: "Limpeza", p: "limpeza" },
      { href: "/admin/manutencao", rotulo: "Manutenção", p: "manutencao" },
      { href: "/admin/bloqueios", rotulo: "Bloqueios", p: "reservas.lancar" },
      { href: "/admin/hospedes", rotulo: "Hóspedes", p: "reservas.ver" },
    ],
  },
  {
    titulo: "Hospedagem",
    itens: [
      { href: "/admin/suites", rotulo: "Suítes", p: "acomodacoes" },
      { href: "/admin/categorias", rotulo: "Categorias e comodidades", p: "acomodacoes" },
      { href: "/admin/tarifas", rotulo: "Tarifas e temporadas", p: "tarifas" },
      { href: "/admin/comercial", rotulo: "Cupons e serviços", p: "comercial" },
      { href: "/admin/canais", rotulo: "Canais e iCal", p: "comercial" },
    ],
  },
  {
    titulo: "Financeiro",
    itens: [
      { href: "/admin/financeiro", rotulo: "Pagamentos", p: "financeiro.ver" },
      { href: "/admin/despesas", rotulo: "Despesas", p: "financeiro.registrar" },
      { href: "/admin/relatorios", rotulo: "Relatórios", p: "financeiro.ver" },
    ],
  },
  {
    titulo: "Site",
    itens: [
      { href: "/admin/site", rotulo: "Dados do estabelecimento", p: "site" },
      { href: "/admin/aparencia", rotulo: "Aparência", p: "site" },
      { href: "/admin/midias", rotulo: "Mídias", p: "site" },
      { href: "/admin/conteudo", rotulo: "Conteúdo", p: "site" },
      { href: "/admin/politicas", rotulo: "Políticas", p: "site" },
    ],
  },
  {
    titulo: "Sistema",
    itens: [
      { href: "/admin/configuracoes", rotulo: "Reservas e pagamentos", p: "configuracao" },
      { href: "/admin/notificacoes", rotulo: "Notificações", p: "configuracao" },
      { href: "/admin/integracoes", rotulo: "Integrações e automações", p: "configuracao" },
      { href: "/admin/usuarios", rotulo: "Usuários", p: "usuarios" },
      { href: "/admin/auditoria", rotulo: "Auditoria", p: "auditoria" },
      { href: "/admin/conta", rotulo: "Minha conta", p: "painel" },
    ],
  },
];

export function NavAdmin({ permissoes }: { permissoes: Permissao[] }) {
  const atual = usePathname();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [atual]);
  return (
    <nav ref={ref} aria-label="Menu do painel" className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
      {GRUPOS.map((g) => {
        const itens = g.itens.filter((i) => permissoes.includes(i.p));
        if (!itens.length) return null;
        return (
          <div key={g.titulo} className="flex shrink-0 gap-1 lg:flex-col">
            <p className="mt-3 mb-0.5 hidden px-3 text-[11px] font-semibold uppercase tracking-wider text-suave lg:block">{g.titulo}</p>
            {itens.map((i) => {
              const ativo = i.href === "/admin" ? atual === "/admin" : atual.startsWith(i.href);
              return (
                <Link key={i.href} href={i.href} aria-current={ativo ? "page" : undefined}
                  className="shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm hover:bg-fundo2 aria-[current=page]:bg-primaria aria-[current=page]:font-semibold aria-[current=page]:text-primaria-contraste">
                  {i.rotulo}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}
