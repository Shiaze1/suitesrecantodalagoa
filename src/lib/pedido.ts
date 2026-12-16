// Leitura dos parâmetros de busca/reserva vindos da URL (nunca confia em preço vindo do cliente).
import { dataValida } from "./hospedagem/datas.ts";

export type Busca = { checkin: string; checkout: string; adultos: number; idades: number[] };
export type UnidadePedida = { suiteId: number; adultos: number; idadesCriancas: number[] };

const primeiro = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function lerIdades(t: string) {
  return t.split(",").filter(Boolean).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 17).slice(0, 10);
}

export function lerBusca(sp: Record<string, string | string[] | undefined>): Partial<Busca> & { valida: boolean } {
  const checkin = primeiro(sp.checkin);
  const checkout = primeiro(sp.checkout);
  const adultos = Math.min(20, Math.max(1, Number(primeiro(sp.adultos)) || 2));
  const idades = lerIdades(primeiro(sp.criancas));
  const valida = dataValida(checkin) && dataValida(checkout) && checkout > checkin;
  return { checkin: dataValida(checkin) ? checkin : undefined, checkout: dataValida(checkout) ? checkout : undefined, adultos, idades, valida };
}

// u=ID:ADULTOS:IDADE,IDADE (repetível para mais de uma suíte)
export function lerUnidades(v: string | string[] | undefined): UnidadePedida[] {
  const lista = (Array.isArray(v) ? v : v ? [v] : []).slice(0, 5);
  return lista.flatMap((x) => {
    const [id, ad, idades = ""] = x.split(":");
    const suiteId = Number(id);
    const adultos = Number(ad);
    if (!Number.isInteger(suiteId) || suiteId <= 0 || !Number.isInteger(adultos) || adultos < 1 || adultos > 20) return [];
    return [{ suiteId, adultos, idadesCriancas: lerIdades(idades) }];
  });
}

export const escreverUnidade = (u: UnidadePedida) => `${u.suiteId}:${u.adultos}:${u.idadesCriancas.join(",")}`;
