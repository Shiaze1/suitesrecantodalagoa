"use client";

import { useEffect, useState } from "react";

// Fotos de fundo do topo da página inicial. Com mais de uma, troca a cada 7 s com transição suave
// (não troca para quem pediu menos movimento no sistema). Um véu escuro garante a leitura do texto.
export function FundoTopo({ fotos }: { fotos: string[] }) {
  const [atual, setAtual] = useState(0);
  useEffect(() => {
    if (fotos.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setAtual((i) => (i + 1) % fotos.length), 7000);
    return () => clearInterval(t);
  }, [fotos.length]);
  return (
    <div aria-hidden className="absolute inset-0">
      {fotos.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={src}
          src={src}
          alt=""
          loading={i === 0 ? "eager" : "lazy"}
          fetchPriority={i === 0 ? "high" : "low"}
          decoding="async"
          className={`absolute inset-0 size-full object-cover transition-[opacity,transform] duration-[1600ms] ease-out motion-reduce:transition-none ${i === atual ? "scale-100 opacity-100" : "scale-105 opacity-0"}`}
        />
      ))}
      <span className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-black/20" />
      <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/25" />
    </div>
  );
}
