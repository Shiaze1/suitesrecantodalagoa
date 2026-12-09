import "server-only";
import type { ItemGaleria } from "@/components/site/galeria";
import { listarMidias, urlMidia, type Midia } from "./midias";

export async function itensGaleria(): Promise<ItemGaleria[]> {
  const ms = await listarMidias({ galeria: true });
  const porId = new Map<number, Midia>(ms.map((m) => [m.id, m]));
  const posters = ms.map((m) => m.posterMidiaId).filter((x): x is number => !!x && !porId.has(x));
  if (posters.length) for (const p of await listarMidias({ ids: posters })) porId.set(p.id, p);
  return ms.map((m) => ({
    id: m.id, src: urlMidia(m.chave), tipo: m.tipo, alt: m.alt, legenda: m.legenda, ilustrativa: m.ilustrativa, categoria: m.categoria,
    poster: m.posterMidiaId ? urlMidia(porId.get(m.posterMidiaId)?.chave) || null : null,
  }));
}
