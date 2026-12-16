// Fundo animado da tela inteira, no contexto da hospedagem à beira da lagoa. Igual em todos os temas:
// só as cores mudam (derivadas das cores do tema). Camadas, de trás para frente:
//   1. gradiente base do tema;
//   2. malha de luz (manchas de cor difusas que derivam devagar);
//   3. ondulações finas, como reflexos na água (arquivo estático, colorido por máscara);
//   4. grade fina de pontos no alto;
//   5. lagoa em perspectiva: brilho do sol no horizonte, ondas que correm devagar, reflexos de luz
//      e um barquinho à deriva;
//   6. grão sutil, que tira o aspecto "chapado" do gradiente;
//   7. luz suave nas bordas.
// Fica fixo atrás de tudo; é só decoração (aria-hidden) e não recebe cliques. Movimento só com motion-safe.

const grao =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E\")";

// Onda periódica (período P) desenhada em 2× a largura, para correr sem emenda (translate de -P).
function onda(y: number, amp: number, p: number) {
  let d = `M-${p} ${y}`;
  for (let x = -p; x < 1440 + 2 * p; x += p) d += ` q ${p / 4} ${-amp} ${p / 2} 0 t ${p / 2} 0`;
  return d;
}

// Ondas: mais perto (embaixo) = maiores, mais fortes e mais rápidas.
const ONDAS = [
  { y: 640, amp: 2.5, p: 90, op: 0.35, dur: 26 },
  { y: 680, amp: 3.5, p: 120, op: 0.45, dur: 22 },
  { y: 725, amp: 5, p: 160, op: 0.55, dur: 18 },
  { y: 778, amp: 7, p: 210, op: 0.65, dur: 15 },
  { y: 840, amp: 9, p: 260, op: 0.75, dur: 12 },
];

export function FundoLagoa() {
  return (
    <div aria-hidden className="fundo-lagoa pointer-events-none fixed inset-0 -z-10 overflow-hidden print:hidden" style={{ background: "var(--fl-base)" }}>
      {/* 2. Malha de luz. */}
      <div
        className="absolute -inset-[10%] motion-safe:animate-deriva"
        style={{
          background:
            "radial-gradient(42% 38% at 14% 10%, var(--fl-malha-1), transparent 70%), radial-gradient(38% 40% at 88% 78%, var(--fl-malha-2), transparent 70%), radial-gradient(60% 34% at 50% -6%, var(--fl-malha-3), transparent 72%), radial-gradient(30% 30% at 70% 30%, var(--fl-malha-1), transparent 75%)",
        }}
      />

      {/* 3. Ondulações. */}
      <div
        className="absolute inset-0"
        style={{
          background: "var(--fl-linha)",
          WebkitMaskImage: "url(/fundo/ondulacoes.svg)",
          maskImage: "url(/fundo/ondulacoes.svg)",
          WebkitMaskSize: "cover",
          maskSize: "cover",
          WebkitMaskPosition: "center",
          maskPosition: "center",
        }}
      />

      {/* 4. Grade de pontos, mais forte no alto e sumindo para baixo. */}
      <div
        className="absolute inset-x-0 top-0 h-[60vh]"
        style={{
          backgroundImage: "radial-gradient(var(--fl-pontos) 1px, transparent 1.4px)",
          backgroundSize: "26px 26px",
          WebkitMaskImage: "radial-gradient(80% 90% at 50% 0%, #000 0%, transparent 75%)",
          maskImage: "radial-gradient(80% 90% at 50% 0%, #000 0%, transparent 75%)",
        }}
      />

      {/* 5. Lagoa em perspectiva. */}
      <svg className="absolute inset-x-0 bottom-0 h-[58vh] w-full" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="fl-agua" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--fl-agua)" stopOpacity="0" />
            <stop offset="0.35" stopColor="var(--fl-agua)" stopOpacity="0.6" />
            <stop offset="1" stopColor="var(--fl-agua)" stopOpacity="1" />
          </linearGradient>
          <radialGradient id="fl-sol" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="var(--fl-brilho)" stopOpacity="0.55" />
            <stop offset="0.45" stopColor="var(--fl-brilho)" stopOpacity="0.16" />
            <stop offset="1" stopColor="var(--fl-brilho)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="fl-reflexo" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="var(--fl-brilho)" stopOpacity="0" />
            <stop offset="0.5" stopColor="var(--fl-brilho)" stopOpacity="0.9" />
            <stop offset="1" stopColor="var(--fl-brilho)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="fl-some" x1="0" x2="0" y1="1" y2="0">
            <stop offset="0" stopColor="#fff" />
            <stop offset="0.7" stopColor="#fff" stopOpacity="0.7" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id="fl-mascara">
            <rect width="1440" height="900" fill="url(#fl-some)" />
          </mask>
        </defs>
        <g mask="url(#fl-mascara)">
          {/* Brilho do sol no horizonte e a água. */}
          <ellipse cx="1010" cy="600" rx="420" ry="150" fill="url(#fl-sol)" className="motion-safe:animate-pulsar" />
          <rect x="0" y="600" width="1440" height="300" fill="url(#fl-agua)" />
          <path d="M0 600 H1440" stroke="var(--fl-onda)" strokeWidth="1.2" />
          {/* Ondas que correm devagar. */}
          {ONDAS.map((o) => (
            <path
              key={o.y}
              d={onda(o.y, o.amp, o.p)}
              fill="none"
              stroke="var(--fl-onda)"
              strokeWidth={1 + o.amp / 6}
              strokeOpacity={o.op}
              strokeLinecap="round"
              className="motion-safe:animate-onda"
              style={{ ["--p" as string]: `-${o.p}px`, animationDuration: `${o.dur}s` }}
            />
          ))}
          {/* Reflexos do sol na água (traços de luz que acendem e apagam). */}
          {[
            [1010, 628, 120, 0], [990, 662, 170, -1.4], [1030, 700, 210, -2.8], [1000, 748, 260, -0.7], [1020, 806, 320, -2.1], [985, 866, 380, -3.3],
          ].map(([x, y, w, atraso]) => (
            <rect key={y} x={x - w / 2} y={y} width={w} height={2 + (y - 600) / 90} rx="2" fill="url(#fl-reflexo)" className="opacity-60 motion-safe:animate-cintilar" style={{ animationDelay: `${atraso}s` }} />
          ))}
          {/* Barquinho à deriva no horizonte. */}
          <g className="motion-safe:animate-barco" fill="var(--fl-barco)">
            <path d="M0 606 l46 0 l-8 9 l-30 0 z" />
            <path d="M22 604 l0 -34 l18 30 z" />
            <path d="M20 604 l0 -26 l-13 24 z" opacity=".75" />
          </g>
        </g>
      </svg>

      {/* 6. Grão. */}
      <div className="absolute inset-0" style={{ backgroundImage: grao, opacity: "var(--fl-grao)" }} />

      {/* 7. Luz nas bordas. */}
      <div className="absolute inset-0" style={{ boxShadow: "inset 0 0 160px var(--fl-borda)" }} />
    </div>
  );
}
