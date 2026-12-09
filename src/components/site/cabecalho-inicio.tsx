"use client";

import Link from "next/link";
import { useState } from "react";
import { IconeCalendario, IconeCama, IconeFechar, IconeMenu } from "../icones";

// Cabeçalho exclusivo da página inicial, conforme o modelo aprovado pelo proprietário.
const LINKS = [
  { href: "/", rotulo: "Início" },
  { href: "/suites", rotulo: "Suítes" },
  { href: "/galeria", rotulo: "Galeria" },
  { href: "/localizacao", rotulo: "Localização" },
  { href: "/contato", rotulo: "Contato" },
  { href: "/minhas-reservas", rotulo: "Minhas reservas" },
];

export const OURO = "#ecb44c";

export function CabecalhoInicio() {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <header className="sticky top-0 z-40 text-white print:hidden" style={{ background: "linear-gradient(90deg,#03221f,#0b2c2b 55%,#06241f)" }}>
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-black">
          Pular para o conteúdo
        </a>
        <div className="inicio-largura flex h-16 items-center justify-between gap-4 lg:h-[clamp(76px,5.65vw,100px)]">
          <Link href="/" className="flex min-w-0 items-center gap-3 lg:gap-4" aria-label="Pepê Recanto da Lagoa — página inicial">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marca/logo-pequeno.webp" alt="" width={64} height={64} className="size-11 shrink-0 rounded-full lg:size-[clamp(56px,4.3vw,76px)]" />
            <span className="min-w-0 leading-none">
              <span className="block truncate font-titulo text-xl font-bold tracking-[-0.01em] sm:text-2xl lg:text-[clamp(1.6rem,2.05vw,2.3rem)]">Pepê Recanto da Lagoa</span>
              <span className="mt-1.5 flex items-center gap-2 whitespace-nowrap text-[9px] uppercase tracking-[0.14em] sm:text-[10px] lg:tracking-[0.22em] text-[#eadfc6] lg:mt-2 lg:text-[clamp(12px,0.85vw,15px)]">
                <span aria-hidden className="h-px w-4 shrink-0 sm:w-6 lg:w-8" style={{ background: OURO }} />
                Suítes - Arraial do Cabo
                <span aria-hidden className="h-px w-4 shrink-0 sm:w-6 lg:w-8" style={{ background: OURO }} />
              </span>
            </span>
          </Link>
          <nav aria-label="Principal" className="hidden items-center gap-7 text-[clamp(16px,1.08vw,19px)] xl:flex 2xl:gap-11">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} aria-current={l.href === "/" ? "page" : undefined} className="relative py-2 text-white/95 hover:text-white">
                {l.rotulo}
                {l.href === "/" && <span aria-hidden className="absolute inset-x-[-10px] -bottom-1 h-[3px] rounded-full" style={{ background: OURO }} />}
              </Link>
            ))}
            <Link href="/disponibilidade" className="ml-3 inline-flex items-center gap-2.5 rounded-xl px-[clamp(20px,1.6vw,30px)] py-[clamp(10px,0.85vw,15px)] text-[clamp(17px,1.15vw,20px)] font-bold text-[#1f1808] shadow-md transition hover:brightness-105" style={{ background: OURO }}>
              <IconeCama width={22} height={22} /> Reservar
            </Link>
          </nav>
          <button type="button" className="grid size-11 place-items-center rounded-lg xl:hidden" aria-expanded={aberto} aria-controls="menu-movel-inicio" aria-label={aberto ? "Fechar menu" : "Abrir menu"} onClick={() => setAberto((v) => !v)}>
            {aberto ? <IconeFechar /> : <IconeMenu />}
          </button>
        </div>
        {aberto && (
          <nav id="menu-movel-inicio" aria-label="Menu" className="inicio-largura grid gap-1 pb-5 xl:hidden">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setAberto(false)} className="rounded-lg px-3 py-3 text-base hover:bg-white/10">{l.rotulo}</Link>
            ))}
            <Link href="/disponibilidade" className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 font-bold text-[#1f1808]" style={{ background: OURO }}>
              <IconeCama width={20} height={20} /> Reservar
            </Link>
          </nav>
        )}
      </header>
      <div className="bg-[#000b0c] px-4 py-[clamp(8px,0.65vw,12px)] text-center text-[13px] text-white/90 sm:text-[clamp(14px,0.98vw,17px)] print:hidden">
        <p className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <IconeCalendario width={20} height={20} style={{ color: OURO }} aria-hidden />
          <strong className="font-bold text-white">Reserve sua suíte!</strong>
          <span aria-hidden>•</span>
          <span>Aproveite nossos melhores períodos em Arraial do Cabo e viva dias inesquecíveis no Pepê Recanto da Lagoa.</span>
        </p>
      </div>
    </>
  );
}
