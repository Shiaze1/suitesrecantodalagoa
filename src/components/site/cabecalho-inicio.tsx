"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { Marca } from "@/lib/aparencia";
import { IconeCalendario, IconeCama, IconeFechar, IconeMenu } from "../icones";

// Cabeçalho no modelo da marca. Tudo vem da Aparência (painel). Na página inicial fica no fluxo
// (com a faixa de aviso); nas demais páginas, quando ativado, fica fixo no topo e sem a faixa.
export type MarcaPublica = Omit<Marca, "logo" | "fotos"> & { logoUrl: string; fotosUrl: string[] };

const externo = (href: string) => /^https:\/\//.test(href);

export function CabecalhoInicio({ m }: { m: MarcaPublica }) {
  const caminho = usePathname();
  const inicio = caminho === "/";
  const [abertoEm, setAbertoEm] = useState<string | null>(null);
  const aberto = abertoEm === caminho;
  const ativo = (href: string) => (href === "/" ? inicio : !externo(href) && caminho.startsWith(href));
  const alvo = (href: string) => (externo(href) ? { target: "_blank", rel: "noopener noreferrer" } : {});
  return (
    <>
      <header
        className={`${inicio ? "sticky" : "fixed inset-x-0"} top-0 z-40 text-white print:hidden`}
        style={{ background: `linear-gradient(90deg, rgba(0,0,0,.12), rgba(255,255,255,.035) 55%, rgba(0,0,0,.05)), ${m.corCabecalho}` }}
      >
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-black">
          Pular para o conteúdo
        </a>
        <div className="inicio-largura flex h-16 items-center justify-between gap-4 lg:h-[clamp(76px,5.65vw,100px)]">
          <Link href="/" className="flex min-w-0 items-center gap-3 lg:gap-4" aria-label={`${m.nome} — página inicial`}>
            {m.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={m.logoUrl} alt="" width={64} height={64} className="size-11 shrink-0 object-contain lg:size-[clamp(56px,4.3vw,76px)]" />
            )}
            <span className="min-w-0 leading-none">
              <span className="block truncate font-titulo text-xl font-bold tracking-[-0.01em] sm:text-2xl lg:text-[clamp(1.6rem,2.05vw,2.3rem)]">{m.nome}</span>
              {m.subtitulo && (
                <span className="mt-1.5 flex items-center gap-2 whitespace-nowrap text-[9px] uppercase tracking-[0.14em] text-[#eadfc6] sm:text-[10px] lg:mt-2 lg:text-[clamp(12px,0.85vw,15px)] lg:tracking-[0.22em]">
                  <span aria-hidden className="h-px w-4 shrink-0 sm:w-6 lg:w-8" style={{ background: m.corDestaque }} />
                  {m.subtitulo}
                  <span aria-hidden className="h-px w-4 shrink-0 sm:w-6 lg:w-8" style={{ background: m.corDestaque }} />
                </span>
              )}
            </span>
          </Link>
          <nav aria-label="Principal" className="hidden items-center gap-7 text-[clamp(16px,1.08vw,19px)] xl:flex 2xl:gap-11">
            {m.menu.map((l) => (
              <Link key={l.href + l.rotulo} href={l.href} {...alvo(l.href)} aria-current={ativo(l.href) ? "page" : undefined} className="relative py-2 text-white/95 hover:text-white">
                {l.rotulo}
                {ativo(l.href) && <span aria-hidden className="absolute inset-x-[-10px] -bottom-1 h-[3px] rounded-full" style={{ background: m.corDestaque }} />}
              </Link>
            ))}
            {m.botao && (
              <Link href={m.botaoLink} {...alvo(m.botaoLink)} className="ml-3 inline-flex items-center gap-2.5 rounded-xl px-[clamp(20px,1.6vw,30px)] py-[clamp(10px,0.85vw,15px)] text-[clamp(17px,1.15vw,20px)] font-bold text-[#1f1808] shadow-md transition hover:brightness-105" style={{ background: m.corDestaque }}>
                <IconeCama width={22} height={22} /> {m.botao}
              </Link>
            )}
          </nav>
          <button type="button" className="grid size-11 place-items-center rounded-lg xl:hidden" aria-expanded={aberto} aria-controls="menu-movel-marca" aria-label={aberto ? "Fechar menu" : "Abrir menu"} onClick={() => setAbertoEm(aberto ? null : caminho)}>
            {aberto ? <IconeFechar /> : <IconeMenu />}
          </button>
        </div>
        {aberto && (
          <nav id="menu-movel-marca" aria-label="Menu" className="inicio-largura grid gap-1 pb-5 xl:hidden">
            {m.menu.map((l) => (
              <Link key={l.href + l.rotulo} href={l.href} {...alvo(l.href)} onClick={() => setAbertoEm(null)} className="rounded-lg px-3 py-3 text-base hover:bg-white/10">{l.rotulo}</Link>
            ))}
            {m.botao && (
              <Link href={m.botaoLink} {...alvo(m.botaoLink)} className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 font-bold text-[#1f1808]" style={{ background: m.corDestaque }}>
                <IconeCama width={20} height={20} /> {m.botao}
              </Link>
            )}
          </nav>
        )}
      </header>
      {inicio && m.faixaAtiva && (m.faixaDestaque || m.faixaTexto) && (
        <div className="px-4 py-[clamp(8px,0.65vw,12px)] text-center text-[13px] text-white/90 sm:text-[clamp(14px,0.98vw,17px)] print:hidden" style={{ background: m.corFaixa }}>
          <p className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <IconeCalendario width={20} height={20} style={{ color: m.corDestaque }} aria-hidden />
            {m.faixaDestaque && <strong className="font-bold text-white">{m.faixaDestaque}</strong>}
            {m.faixaDestaque && m.faixaTexto && <span aria-hidden>•</span>}
            {m.faixaTexto && <span>{m.faixaTexto}</span>}
          </p>
        </div>
      )}
    </>
  );
}
