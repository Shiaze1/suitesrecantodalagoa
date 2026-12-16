import type { ReactNode } from "react";

const ESPACOS = { compacto: "py-12", normal: "py-16 sm:py-20", amplo: "py-20 sm:py-28" };

export function Secao({ id, titulo, descricao, espaco = "normal", alternada, children }: { id?: string; titulo: string; descricao?: string; espaco?: keyof typeof ESPACOS; alternada?: boolean; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-titulo` : undefined} className={ESPACOS[espaco]} style={alternada ? { background: "color-mix(in oklab, var(--t-fundo2) 60%, transparent)" } : undefined}>
      <div className="container-site">
        <header className="mb-10 max-w-2xl">
          <div className="linha-decorativa mb-4" aria-hidden />
          <h2 id={id ? `${id}-titulo` : undefined} className="text-3xl sm:text-4xl">{titulo}</h2>
          {descricao && <p className="mt-3 text-base text-suave sm:text-lg">{descricao}</p>}
        </header>
        {children}
      </div>
    </section>
  );
}

export function CabecalhoPagina({ titulo, descricao, children }: { titulo: string; descricao?: string; children?: ReactNode }) {
  return (
    <div className="pt-28 pb-10 sm:pt-36" style={{ background: "color-mix(in oklab, var(--t-fundo2) 60%, transparent)" }}>
      <div className="container-site">
        <div className="linha-decorativa mb-4" aria-hidden />
        <h1 className="text-4xl sm:text-5xl">{titulo}</h1>
        {descricao && <p className="mt-3 max-w-2xl text-lg text-suave">{descricao}</p>}
        {children}
      </div>
    </div>
  );
}
