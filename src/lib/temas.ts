// Sistema de design: cada tema define TODOS os tokens (cores, superfícies, tipografia, raios,
// sombras, estados do calendário, decoração). O CSS usa apenas variáveis; trocar o tema troca
// cabeçalho, rodapé, cartões, botões, formulários, calendário e animações de forma coerente.

export type IdTema = "natural" | "tropical" | "rustico" | "minimalista" | "noite";

export type Tokens = {
  fundo: string; fundo2: string; superficie: string; superficieForte: string; texto: string; textoSuave: string; borda: string;
  primaria: string; primariaForte: string; primariaContraste: string; destaque: string; destaqueContraste: string;
  cabecalho: string; cabecalhoTexto: string; rodape: string; rodapeTexto: string; sobreposicao: string;
  raio: string; sombra: string; textura: string; decoracao: string;
};

export type Tema = { id: IdTema; nome: string; descricao: string; modo: "claro" | "escuro"; fonteTitulo: "playfair" | "cormorant"; fonteTexto: "inter" | "manrope"; tokens: Tokens };

export const TEMAS: Tema[] = [
  {
    id: "natural", nome: "Natural Premium", descricao: "Creme, verde e madeira. Tranquilo e sofisticado.", modo: "claro", fonteTitulo: "playfair", fonteTexto: "inter",
    tokens: {
      fundo: "#F5F0E6", fundo2: "#EDE4D3", superficie: "#FFFCF6", superficieForte: "#D9C9B1", texto: "#1F2E2A", textoSuave: "#55635D", borda: "#D9C9B1",
      primaria: "#47786E", primariaForte: "#234B43", primariaContraste: "#FFFFFF", destaque: "#C29D63", destaqueContraste: "#1F2E2A",
      cabecalho: "rgba(245,240,230,0.92)", cabecalhoTexto: "#234B43", rodape: "#234B43", rodapeTexto: "#F5F0E6", sobreposicao: "rgba(20,38,34,0.55)",
      raio: "1rem", sombra: "0 10px 30px -12px rgba(35,75,67,0.25)", textura: "radial-gradient(rgba(35,75,67,0.06) 1px, transparent 1px)", decoracao: "#C29D63",
    },
  },
  {
    id: "tropical", nome: "Refúgio Tropical", descricao: "Branco, turquesa e azul. Leve e luminoso.", modo: "claro", fonteTitulo: "cormorant", fonteTexto: "manrope",
    tokens: {
      fundo: "#F7FBFB", fundo2: "#E3F3F3", superficie: "#FFFFFF", superficieForte: "#BFE3E1", texto: "#0F2E3A", textoSuave: "#4B6670", borda: "#CBE6E5",
      primaria: "#0E7C86", primariaForte: "#0B4F6C", primariaContraste: "#FFFFFF", destaque: "#F2B866", destaqueContraste: "#0F2E3A",
      cabecalho: "rgba(255,255,255,0.92)", cabecalhoTexto: "#0B4F6C", rodape: "#0B4F6C", rodapeTexto: "#EAF7F7", sobreposicao: "rgba(6,40,56,0.5)",
      raio: "1.25rem", sombra: "0 10px 30px -12px rgba(11,79,108,0.25)", textura: "radial-gradient(rgba(14,124,134,0.07) 1px, transparent 1px)", decoracao: "#0E7C86",
    },
  },
  {
    id: "rustico", nome: "Aconchego Rústico", descricao: "Terracota, marrom e bege. Caloroso e acolhedor.", modo: "claro", fonteTitulo: "playfair", fonteTexto: "manrope",
    tokens: {
      fundo: "#F6EFE6", fundo2: "#EBDCCB", superficie: "#FFFAF4", superficieForte: "#DCC4A8", texto: "#3A2A20", textoSuave: "#6E5B4E", borda: "#DCC4A8",
      primaria: "#A4532F", primariaForte: "#6B3A22", primariaContraste: "#FFFFFF", destaque: "#C9A227", destaqueContraste: "#3A2A20",
      cabecalho: "rgba(246,239,230,0.94)", cabecalhoTexto: "#6B3A22", rodape: "#4A2E1F", rodapeTexto: "#F6EFE6", sobreposicao: "rgba(48,28,18,0.55)",
      raio: "0.75rem", sombra: "0 10px 30px -12px rgba(107,58,34,0.3)", textura: "repeating-linear-gradient(45deg, rgba(107,58,34,0.035) 0 2px, transparent 2px 9px)", decoracao: "#A4532F",
    },
  },
  {
    id: "minimalista", nome: "Minimalista Elegante", descricao: "Branco, cinza suave e neutros. Limpo e atemporal.", modo: "claro", fonteTitulo: "cormorant", fonteTexto: "inter",
    tokens: {
      fundo: "#FAFAF9", fundo2: "#F0EFED", superficie: "#FFFFFF", superficieForte: "#E2E0DC", texto: "#1C1C1A", textoSuave: "#5E5D59", borda: "#E2E0DC",
      primaria: "#2F2F2C", primariaForte: "#111110", primariaContraste: "#FFFFFF", destaque: "#9C8A6C", destaqueContraste: "#FFFFFF",
      cabecalho: "rgba(255,255,255,0.94)", cabecalhoTexto: "#1C1C1A", rodape: "#1C1C1A", rodapeTexto: "#F0EFED", sobreposicao: "rgba(17,17,16,0.45)",
      raio: "0.375rem", sombra: "0 8px 24px -14px rgba(0,0,0,0.25)", textura: "none", decoracao: "#9C8A6C",
    },
  },
  {
    id: "noite", nome: "Noite Premium", descricao: "Verde escuro, dourado e luz quente.", modo: "escuro", fonteTitulo: "playfair", fonteTexto: "inter",
    tokens: {
      fundo: "#0F1F1B", fundo2: "#152B25", superficie: "#18302A", superficieForte: "#21413A", texto: "#F1EADB", textoSuave: "#BCB3A1", borda: "#2B4A42",
      primaria: "#C29D63", primariaForte: "#E0BE84", primariaContraste: "#0F1F1B", destaque: "#E7C98F", destaqueContraste: "#0F1F1B",
      cabecalho: "rgba(15,31,27,0.9)", cabecalhoTexto: "#F1EADB", rodape: "#0A1613", rodapeTexto: "#E9E1CF", sobreposicao: "rgba(5,12,10,0.6)",
      raio: "1rem", sombra: "0 12px 34px -12px rgba(0,0,0,0.6)", textura: "radial-gradient(rgba(194,157,99,0.08) 1px, transparent 1px)", decoracao: "#C29D63",
    },
  },
];

export const temaPorId = (id: string | null | undefined) => TEMAS.find((t) => t.id === id) ?? TEMAS[0];

// Contraste WCAG para validar cores personalizadas (evita configurações ilegíveis).
function luminancia(hex: string) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contraste(a: string, b: string) {
  const la = luminancia(a);
  const lb = luminancia(b);
  if (la == null || lb == null) return 0;
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export type CoresPersonalizadas = { primaria?: string; primariaForte?: string; destaque?: string };

// Aplica cores personalizadas somente se mantiverem contraste mínimo (4.5:1 com o texto do botão/fundo).
export function tokensComPersonalizacao(t: Tema, c: CoresPersonalizadas | undefined): { tokens: Tokens; avisos: string[] } {
  const tokens = { ...t.tokens };
  const avisos: string[] = [];
  const hex = (v?: string) => (v && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined);
  const p = hex(c?.primaria);
  if (p) {
    if (contraste(p, tokens.primariaContraste) >= 4.5 && contraste(p, tokens.fundo) >= 3) tokens.primaria = p;
    else avisos.push(`A cor principal ${p} não tem contraste suficiente; mantida a cor do tema.`);
  }
  const pf = hex(c?.primariaForte);
  if (pf) {
    if (contraste(pf, tokens.fundo) >= 4.5) {
      tokens.primariaForte = pf;
      tokens.cabecalhoTexto = t.modo === "claro" ? pf : tokens.cabecalhoTexto;
      tokens.rodape = t.modo === "claro" ? pf : tokens.rodape;
    } else avisos.push(`A cor forte ${pf} não tem contraste suficiente com o fundo; mantida a cor do tema.`);
  }
  const d = hex(c?.destaque);
  if (d) {
    if (contraste(d, tokens.destaqueContraste) >= 3) tokens.destaque = tokens.decoracao = d;
    else avisos.push(`A cor de destaque ${d} não tem contraste suficiente; mantida a cor do tema.`);
  }
  return { tokens, avisos };
}

export function cssDosTokens(tokens: Tokens) {
  const k = (s: string) => s.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
  return Object.entries(tokens).map(([n, v]) => `--t-${k(n)}:${v};`).join("");
}
