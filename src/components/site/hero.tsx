"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

type Props = {
  tipo: "gradiente" | "imagem" | "carrossel" | "video";
  imagens: { src: string; alt: string }[];
  imagemMobile: string | null;
  video: string | null;
  poster: string | null;
  transicaoSeg: number;
  escurecimento: number;
  desfoque: number;
  posicao: string;
  altura: "media" | "alta" | "tela";
  children: React.ReactNode;
};

const CONSULTA = "(prefers-reduced-motion: reduce)";
function assinarMovimento(f: () => void) {
  const m = window.matchMedia(CONSULTA);
  m.addEventListener("change", f);
  return () => m.removeEventListener("change", f);
}

const ALTURAS = { media: "min-h-[70vh]", alta: "min-h-[85vh]", tela: "min-h-svh" };

// Hero da página inicial. Vídeo nunca toca com som; com "reduzir movimento" vira imagem estática.
export function Hero({ tipo, imagens, imagemMobile, video, poster, transicaoSeg, escurecimento, desfoque, posicao, altura, children }: Props) {
  const [i, setI] = useState(0);
  const reduzir = useSyncExternalStore(assinarMovimento, () => window.matchMedia(CONSULTA).matches, () => false);
  useEffect(() => {
    if (tipo !== "carrossel" || imagens.length < 2 || reduzir) return;
    const t = setInterval(() => setI((x) => (x + 1) % imagens.length), Math.max(4, transicaoSeg) * 1000);
    return () => clearInterval(t);
  }, [tipo, imagens.length, transicaoSeg, reduzir]);

  const fotos = tipo === "imagem" ? imagens.slice(0, 1) : imagens;
  return (
    <section className={`relative isolate flex items-center overflow-hidden ${ALTURAS[altura]}`} aria-label="Apresentação">
      <div className="absolute inset-0 -z-10" style={{ background: "linear-gradient(135deg, var(--t-primaria-forte), var(--t-primaria) 55%, var(--t-destaque))" }}>
        {tipo === "video" && video && !reduzir ? (
          <video className="h-full w-full object-cover" autoPlay muted loop playsInline poster={poster ?? undefined} preload="metadata" aria-hidden style={{ objectPosition: posicao, filter: desfoque ? `blur(${desfoque}px)` : undefined }}>
            <source src={video} type="video/mp4" />
          </video>
        ) : tipo === "video" && poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={poster} alt="" className="h-full w-full object-cover" style={{ objectPosition: posicao }} />
        ) : (
          fotos.map((f, k) => (
            <picture key={f.src}>
              {k === 0 && imagemMobile && <source media="(max-width: 640px)" srcSet={imagemMobile} />}
              { }
              <img
                src={f.src}
                alt={k === i ? f.alt : ""}
                fetchPriority={k === 0 ? "high" : "low"}
                loading={k === 0 ? "eager" : "lazy"}
                className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-[1500ms] ${k === i ? "opacity-100" : "opacity-0"} ${!reduzir && k === i ? "kenburns" : ""}`}
                style={{ objectPosition: posicao, filter: desfoque ? `blur(${desfoque}px)` : undefined }}
              />
            </picture>
          ))
        )}
        <div className="absolute inset-0" style={{ background: `rgba(0,0,0,${Math.min(80, Math.max(0, escurecimento)) / 100})` }} />
      </div>
      <div className="container-site w-full py-28 text-white">{children}</div>
    </section>
  );
}
