import type { MarcaPublica } from "./cabecalho-inicio";

// Topo da página inicial no modelo da marca (textos, foto, logo e cores vêm da Aparência).
// A foto e o logo ficam numa moldura com proporção fixa (1770×446): no computador o logo fica
// sempre no mesmo ponto da foto; no celular a foto é centralizada e o logo aparece abaixo do texto.
export function HeroInicio({ m }: { m: MarcaPublica }) {
  return (
    <section aria-labelledby="titulo-inicio" className="relative h-[460px] overflow-hidden bg-[#1d3a3c] md:h-[max(380px,25.2vw)]">
      <div className="absolute top-0 left-[calc(50%-845px)] aspect-[1770/446] h-full md:right-0 md:left-auto">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={m.fundoUrl} alt="" className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" />
        {m.logoNoTopo && m.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={m.logoUrl} alt={`Logo ${m.nome}`} className="absolute hidden aspect-square object-contain md:block" style={{ left: "71.47%", top: "4.26%", width: "19.89%" }} />
        )}
      </div>
      <div className="inicio-largura relative flex h-full flex-col justify-start pt-10 text-white md:pt-[3.3%]">
        <div className="max-w-[92%] md:max-w-[52%] lg:max-w-[64%]" style={{ textShadow: "0 2px 12px rgba(0,0,0,.35)" }}>
          <span aria-hidden className="block h-1 w-16 rounded-full lg:w-[4.3vw] lg:max-w-[84px]" style={{ background: m.corDestaque }} />
          <h1 id="titulo-inicio" className="mt-4 text-5xl leading-[1.05] font-normal lg:mt-5 lg:text-[clamp(3.5rem,4.6vw,5rem)]">{m.titulo || m.nome}</h1>
          {m.texto && <p className="mt-4 text-lg leading-snug text-white/95 lg:text-[clamp(1.1rem,1.3vw,1.45rem)]">{m.texto}</p>}
        </div>
        {m.logoNoTopo && m.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={m.logoUrl} alt="" aria-hidden className="mt-6 size-40 self-center object-contain md:hidden" />
        )}
      </div>
    </section>
  );
}
