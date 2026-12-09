"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { IconeFechar, IconeMenu } from "../icones";
import { CabecalhoInicio, type MarcaPublica } from "./cabecalho-inicio";

const LINKS = [
  { href: "/suites", rotulo: "Suítes" },
  { href: "/sobre", rotulo: "Sobre" },
  { href: "/galeria", rotulo: "Galeria" },
  { href: "/localizacao", rotulo: "Localização" },
  { href: "/contato", rotulo: "Contato" },
  { href: "/minhas-reservas", rotulo: "Minhas reservas" },
];

// Cabeçalho fixo; transparente sobre o hero da página inicial (se configurado) e sólido ao rolar.
export function Cabecalho({ nome, slogan, logo, transparente, marca, marcaNoInicio, marcaEmTodas }: { nome: string; slogan: string; logo: string | null; transparente: boolean; marca: MarcaPublica | null; marcaNoInicio: boolean; marcaEmTodas: boolean }) {
  const caminho = usePathname();
  const [rolou, setRolou] = useState(false);
  // Menu móvel aberto vale só para a página em que foi aberto (fecha sozinho ao navegar).
  const [abertoEm, setAbertoEm] = useState<string | null>(null);
  const aberto = abertoEm === caminho;
  const setAberto = (v: boolean | ((a: boolean) => boolean)) => setAbertoEm((atual) => ((typeof v === "function" ? v(atual === caminho) : v) ? caminho : null));
  const sobreHero = transparente && caminho === "/" && !rolou && !aberto;

  useEffect(() => {
    const f = () => setRolou(window.scrollY > 40);
    requestAnimationFrame(f);
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);

  if (marca && (marcaEmTodas || (marcaNoInicio && caminho === "/"))) return <CabecalhoInicio m={marca} />;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 print:hidden ${sobreHero ? "bg-transparent text-white" : "shadow-sm"}`}
      style={sobreHero ? undefined : { background: "var(--t-cabecalho)", color: "var(--t-cabecalho-texto)" }}
    >
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-black">
        Pular para o conteúdo
      </a>
      <div className="container-site flex h-16 items-center justify-between gap-4 sm:h-20">
        <Link href="/" className="flex min-w-0 items-center gap-3" aria-label={`${nome} — página inicial`}>
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" className="h-10 w-auto sm:h-12" />
          ) : (
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full border border-current/40 font-titulo text-base tracking-tight">SR</span>
          )}
          <span className="min-w-0 leading-tight">
            <span className="block truncate font-titulo text-lg sm:text-xl">{nome.split(" — ")[0]}</span>
            <span className="block truncate text-[11px] uppercase tracking-[0.2em] opacity-80">{nome.split(" — ")[1] ?? slogan}</span>
          </span>
        </Link>
        <nav aria-label="Principal" className="hidden items-center gap-6 text-sm font-medium lg:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={caminho.startsWith(l.href) ? "page" : undefined} className="opacity-90 hover:opacity-100 aria-[current=page]:underline aria-[current=page]:underline-offset-8">
              {l.rotulo}
            </Link>
          ))}
          <Link href="/disponibilidade" className="botao-destaque">Reservar</Link>
        </nav>
        <button type="button" className="grid size-11 place-items-center rounded-lg lg:hidden" aria-expanded={aberto} aria-controls="menu-movel" aria-label={aberto ? "Fechar menu" : "Abrir menu"} onClick={() => setAberto((v) => !v)}>
          {aberto ? <IconeFechar /> : <IconeMenu />}
        </button>
      </div>
      {aberto && (
        <nav id="menu-movel" aria-label="Menu" className="container-site grid gap-1 pb-5 lg:hidden">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-lg px-3 py-3 text-base hover:bg-black/5">{l.rotulo}</Link>
          ))}
          <Link href="/disponibilidade" className="botao-destaque mt-2">Consultar disponibilidade</Link>
        </nav>
      )}
    </header>
  );
}
