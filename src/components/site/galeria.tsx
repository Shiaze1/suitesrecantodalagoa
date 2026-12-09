"use client";

import { useEffect, useState } from "react";
import { IconeFechar, IconePlay } from "../icones";

export type ItemGaleria = { id: number; src: string; tipo: "imagem" | "video"; alt: string; legenda: string; poster: string | null; ilustrativa: boolean; categoria: string };

// Galeria com filtro por categoria e visualização ampliada acessível (Esc fecha, setas navegam).
export function Galeria({ itens, categorias }: { itens: ItemGaleria[]; categorias?: string[] }) {
  const [filtro, setFiltro] = useState("");
  const [aberto, setAberto] = useState<number | null>(null);
  const lista = filtro ? itens.filter((i) => i.categoria === filtro) : itens;
  const atual = aberto == null ? null : lista[aberto];

  useEffect(() => {
    if (aberto == null) return;
    const f = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAberto(null);
      if (e.key === "ArrowRight") setAberto((x) => (x == null ? x : (x + 1) % lista.length));
      if (e.key === "ArrowLeft") setAberto((x) => (x == null ? x : (x - 1 + lista.length) % lista.length));
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [aberto, lista.length]);

  if (!itens.length) return <p className="text-suave">As fotos e vídeos do estabelecimento serão publicados em breve.</p>;
  return (
    <div>
      {categorias && categorias.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filtrar galeria">
          {["", ...categorias].map((c) => (
            <button key={c || "todas"} type="button" aria-pressed={filtro === c} onClick={() => setFiltro(c)} className={filtro === c ? "botao" : "botao-contorno"}>
              {c || "Todas"}
            </button>
          ))}
        </div>
      )}
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {lista.map((m, k) => (
          <li key={m.id} className={k % 7 === 0 ? "col-span-2 row-span-2" : ""}>
            <button type="button" onClick={() => setAberto(k)} className="group relative block aspect-square w-full overflow-hidden rounded-[var(--raio)]" aria-label={`Ampliar: ${m.alt || m.legenda || "mídia"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.tipo === "video" ? (m.poster ?? "") : m.src} alt={m.alt} loading="lazy" className="h-full w-full bg-black/10 object-cover transition duration-500 group-hover:scale-105" />
              {m.tipo === "video" && <span className="absolute inset-0 grid place-items-center bg-black/25 text-white"><IconePlay width={40} height={40} /></span>}
              {m.ilustrativa && <span className="selo absolute bottom-2 left-2 bg-black/60 text-white">Ilustrativa</span>}
            </button>
          </li>
        ))}
      </ul>
      {atual && (
        <div role="dialog" aria-modal="true" aria-label="Mídia ampliada" className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4" onClick={() => setAberto(null)}>
          <button type="button" className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-white/10 text-white" aria-label="Fechar" onClick={() => setAberto(null)} autoFocus>
            <IconeFechar />
          </button>
          <div className="max-h-[85vh] max-w-5xl" onClick={(e) => e.stopPropagation()}>
            {atual.tipo === "video" ? (
              <video src={atual.src} poster={atual.poster ?? undefined} controls autoPlay muted playsInline className="max-h-[80vh] w-auto" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={atual.src} alt={atual.alt} className="max-h-[80vh] w-auto object-contain" />
            )}
            {(atual.legenda || atual.ilustrativa) && <p className="mt-3 text-center text-sm text-white/85">{atual.legenda}{atual.ilustrativa ? " (imagem ilustrativa)" : ""}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
