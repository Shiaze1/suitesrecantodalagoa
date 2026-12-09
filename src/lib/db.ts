import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { cache } from "react";
import { configSitePadrao, type ConfigSite } from "./hospedagem/config.ts";
import { lerConfigBruta } from "./motor/bd.ts";
import { lerConfigReservas } from "./motor/catalogo.ts";

export async function banco(): Promise<D1Database> {
  return (await getCloudflareContext({ async: true })).env.DB;
}

export async function midiaBucket(): Promise<R2Bucket> {
  return (await getCloudflareContext({ async: true })).env.MIDIA;
}

// Uma leitura por requisição.
export const obterConfigSite = cache(async (): Promise<ConfigSite> => ({ ...configSitePadrao, ...((await lerConfigBruta<Partial<ConfigSite>>(await banco(), "site")) ?? {}) }));
export const obterConfigReservas = cache(async () => lerConfigReservas(await banco()));

export { agoraISO, executar, lote, todas, uma, gravarConfigBruta, lerConfigBruta } from "./motor/bd.ts";
