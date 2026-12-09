import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;

function Base(props: P) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      width={20}
      height={20}
      {...props}
    />
  );
}

export const IconeCalendario = (p: P) => (
  <Base {...p}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M16 3v4M8 3v4M3 10h18" />
  </Base>
);
export const IconeRelogio = (p: P) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Base>
);
export const IconeSeta = (p: P) => (
  <Base {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Base>
);
export const IconeVoltar = (p: P) => (
  <Base {...p}>
    <path d="M19 12H5M11 18l-6-6 6-6" />
  </Base>
);
export const IconeEscudo = (p: P) => (
  <Base {...p}>
    <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />
    <path d="m9 12 2 2 4-4" />
  </Base>
);
export const IconeCelular = (p: P) => (
  <Base {...p}>
    <rect x="6" y="2" width="12" height="20" rx="2.5" />
    <path d="M11 18h2" />
  </Base>
);
export const IconeCheck = (p: P) => (
  <Base {...p}>
    <path d="m5 12 5 5L20 7" />
  </Base>
);
export const IconeBusca = (p: P) => (
  <Base {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </Base>
);
export const IconePredio = (p: P) => (
  <Base {...p}>
    <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M3 21h18M8 7h4M8 11h4M8 15h4" />
  </Base>
);
export const IconeConversa = (p: P) => (
  <Base {...p}>
    <path d="M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4A8 8 0 1 1 20 11.5Z" />
    <path d="M9 10.5c.5 2 2.2 3.6 4.3 4.2l1.2-1.2 1.8.8" />
  </Base>
);
export const IconeCartao = (p: P) => (
  <Base {...p}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M3 10h18M7 15h4" />
  </Base>
);
export const IconePix = (p: P) => (
  <Base {...p}>
    <path d="m12 3 9 9-9 9-9-9 9-9Z" />
    <path d="m8 12 4 4 4-4-4-4-4 4Z" />
  </Base>
);
export const IconeBoleto = (p: P) => (
  <Base {...p}>
    <path d="M4 6v12M7 6v12M10 6v12M14 6v12M16 6v12M20 6v12" />
  </Base>
);
export const IconeInstagram = (p: P) => (
  <Base {...p}>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <path d="M17.5 6.5h.01" />
  </Base>
);
export const IconeFacebook = (p: P) => (
  <Base {...p}>
    <path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V10H6v4h3v7h4v-7h3l1-4h-4V7a1 1 0 0 1 1-1h2V3Z" />
  </Base>
);
export const IconeYoutube = (p: P) => (
  <Base {...p}>
    <rect x="2" y="5" width="20" height="14" rx="4" />
    <path d="m10 9 5 3-5 3V9Z" />
  </Base>
);
export const IconeTiktok = (p: P) => (
  <Base {...p}>
    <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.5 2.5 2.5 4.5 5 5" />
  </Base>
);
export const IconeAspas = (p: P) => (
  <Base {...p}>
    <path d="M10 7H6a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h2v1a3 3 0 0 1-3 3M20 7h-4a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h2v1a3 3 0 0 1-3 3" />
  </Base>
);

export const IconeCama = (p: P) => (
  <Base {...p}>
    <path d="M3 18V8M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5M7 11.5h.01" />
  </Base>
);
export const IconePessoas = (p: P) => (
  <Base {...p}>
    <circle cx="9" cy="8" r="3" />
    <path d="M3 19c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 0 1 0 6M18 14c2 .5 3 2.4 3 5" />
  </Base>
);
export const IconeLocal = (p: P) => (
  <Base {...p}>
    <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11Z" />
    <circle cx="12" cy="10" r="2.5" />
  </Base>
);
export const IconeFolha = (p: P) => (
  <Base {...p}>
    <path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14M5 19l7-7" />
  </Base>
);
export const IconeWifi = (p: P) => (
  <Base {...p}>
    <path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01" />
  </Base>
);
export const IconeCarro = (p: P) => (
  <Base {...p}>
    <path d="M5 16V11l2-5h10l2 5v5M3 16h18v2H3zM7 11h10M7 19v1M17 19v1" />
  </Base>
);
export const IconeNeve = (p: P) => (
  <Base {...p}>
    <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" />
  </Base>
);
export const IconePiscina = (p: P) => (
  <Base {...p}>
    <path d="M3 18c2 1.3 4 1.3 6 0s4-1.3 6 0 4 1.3 6 0M8 15V5a2 2 0 0 1 4 0M16 15V5a2 2 0 0 0-4 0M8 9h8" />
  </Base>
);
export const IconeCafe = (p: P) => (
  <Base {...p}>
    <path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9ZM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3" />
  </Base>
);
export const IconeTv = (p: P) => (
  <Base {...p}>
    <rect x="3" y="5" width="18" height="12" rx="2" />
    <path d="M8 21h8" />
  </Base>
);
export const IconeChave = (p: P) => (
  <Base {...p}>
    <circle cx="8" cy="15" r="4" />
    <path d="m11 12 9-9M17 6l3 3M15 8l2 2" />
  </Base>
);
export const IconeMenu = (p: P) => (
  <Base {...p}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Base>
);
export const IconeFechar = (p: P) => (
  <Base {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Base>
);
export const IconeWhatsapp = (p: P) => (
  <Base {...p}>
    <path d="M4 20l1.3-4A8 8 0 1 1 8 18.7L4 20Z" />
    <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-1.8-1.8l.8-1-1-2L9 9.5Z" />
  </Base>
);
export const IconeEstrela = (p: P) => (
  <Base {...p}>
    <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />
  </Base>
);
export const IconePlay = (p: P) => (
  <Base {...p}>
    <path d="M7 4v16l13-8L7 4Z" />
  </Base>
);

// Ícone de comodidade pelo nome cadastrado (lista fixa e segura; sem HTML vindo do banco).
export const ICONES_COMODIDADE = {
  wifi: IconeWifi, cama: IconeCama, pessoas: IconePessoas, carro: IconeCarro, neve: IconeNeve, piscina: IconePiscina, cafe: IconeCafe,
  tv: IconeTv, chave: IconeChave, folha: IconeFolha, local: IconeLocal, estrela: IconeEstrela, check: IconeCheck, escudo: IconeEscudo,
  floco: IconeNeve, ondas: IconePiscina, lagoa: IconePiscina, xicara: IconeCafe, arvore: IconeFolha, toalha: IconeCheck, chuveiro: IconeCheck,
} as const;
export function IconeComodidade({ nome, ...p }: P & { nome: string }) {
  const C = ICONES_COMODIDADE[nome as keyof typeof ICONES_COMODIDADE] ?? IconeCheck;
  return <C {...p} />;
}
