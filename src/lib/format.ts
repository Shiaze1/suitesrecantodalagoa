const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatarPreco(centavos: number) {
  return brl.format(centavos / 100);
}

// "11999990000" → "(11) 99999-0000"; outros formatos ficam como vieram.
export function formatarTelefone(t: string) {
  const d = t.replace(/\D/g, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t;
}

// "1.234,56" | "1234.56" | "1234" → centavos (inteiro). Inválido → NaN.
export function lerReais(texto: string | null | undefined): number {
  const t = String(texto ?? "").trim().replace(/[R$\s]/g, "");
  if (!t) return NaN;
  const normal = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  if (!/^-?\d+(\.\d{1,2})?$/.test(normal)) return NaN;
  return Math.round(Number(normal) * 100);
}

export const reaisParaCampo = (centavos: number | null | undefined) => (centavos == null ? "" : (centavos / 100).toFixed(2).replace(".", ","));

export function formatarDataHora(iso: string, fuso = "America/Sao_Paulo") {
  return new Date(iso).toLocaleString("pt-BR", { timeZone: fuso, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
