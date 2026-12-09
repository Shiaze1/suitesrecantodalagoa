import { OURO } from "./cabecalho-inicio";

// Topo da página inicial conforme o modelo aprovado. A foto e o logo ficam numa moldura com a
// proporção original (1770×446): no computador o logo fica sempre no mesmo ponto da foto; no
// celular a foto é centralizada no pôr do sol e o logo aparece abaixo do texto.
export function HeroInicio() {
  return (
    <section aria-labelledby="titulo-inicio" className="relative h-[460px] overflow-hidden bg-[#1d3a3c] md:h-[max(380px,25.2vw)]">
      <div className="absolute top-0 left-[calc(50%-845px)] aspect-[1770/446] h-full md:right-0 md:left-auto">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/marca/hero.webp" alt="" className="absolute inset-0 h-full w-full" fetchPriority="high" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/marca/logo.webp"
          alt="Logo Pepê Recanto da Lagoa — Suítes, Arraial do Cabo"
          className="absolute hidden rounded-full md:block"
          style={{ left: "71.47%", top: "4.26%", width: "19.89%" }}
        />
      </div>
      <div className="inicio-largura relative flex h-full flex-col justify-start pt-10 text-white md:pt-[3.3%]">
        <div className="max-w-[92%] md:max-w-[52%] lg:max-w-[64%]" style={{ textShadow: "0 2px 12px rgba(0,0,0,.35)" }}>
          <span aria-hidden className="block h-1 w-16 rounded-full lg:w-[4.3vw] lg:max-w-[84px]" style={{ background: OURO }} />
          <h1 id="titulo-inicio" className="mt-4 text-5xl leading-[1.05] font-normal lg:mt-5 lg:text-[clamp(3.5rem,4.6vw,5rem)]">Nossas suítes</h1>
          <p className="mt-4 text-lg leading-snug text-white/95 lg:text-[clamp(1.1rem,1.3vw,1.45rem)]">
            Conforto, descanso e a tranquilidade da Lagoa da Figueira, pertinho de Arraial do Cabo.
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/marca/logo.webp" alt="" aria-hidden className="mt-6 size-40 self-center rounded-full md:hidden" />
      </div>
    </section>
  );
}
