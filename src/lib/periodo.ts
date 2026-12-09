import { dataValida, diferencaDias, hojeNoFuso, somarDias } from "./hospedagem/datas.ts";

// Período de relatório [inicio, fim) a partir da URL; padrão = mês corrente. Limitado a 366 dias.
export function lerPeriodo(sp: Record<string, string | string[] | undefined>, fuso?: string) {
  const hoje = hojeNoFuso(fuso);
  const primeiro = `${hoje.slice(0, 8)}01`;
  const proximo = (() => {
    const [a, m] = hoje.split("-").map(Number);
    return m === 12 ? `${a + 1}-01-01` : `${a}-${String(m + 1).padStart(2, "0")}-01`;
  })();
  const i = typeof sp.inicio === "string" && dataValida(sp.inicio) ? sp.inicio : primeiro;
  let f = typeof sp.fim === "string" && dataValida(sp.fim) ? sp.fim : proximo;
  if (f <= i) f = somarDias(i, 1);
  if (diferencaDias(i, f) > 366) f = somarDias(i, 366);
  return { inicio: i, fim: f };
}

// Converte datas locais (America/Sao_Paulo, UTC−3 fixo desde 2019) em instantes ISO para filtrar campos *_em.
export const inicioISO = (data: string) => new Date(`${data}T00:00:00-03:00`).toISOString();
