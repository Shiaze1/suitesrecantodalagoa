import { midiaBucket } from "@/lib/db";
import { chavePublicaValida } from "@/lib/midias";

// Entrega das mídias PÚBLICAS do R2 (fotos, banners, vídeos). Documentos privados nunca passam aqui.
// Suporta Range (vídeo) e requisições condicionais; chaves são únicas → cache imutável.
export async function GET(req: Request, ctx: RouteContext<"/midia/[...chave]">) {
  const chave = (await ctx.params).chave.join("/");
  if (!chavePublicaValida(chave)) return new Response("Não encontrado.", { status: 404 });
  const bucket = await midiaBucket();
  const obj = await bucket.get(chave, { range: req.headers, onlyIf: req.headers });
  if (!obj) return new Response("Não encontrado.", { status: 404 });
  const h = new Headers();
  obj.writeHttpMetadata(h);
  h.set("etag", obj.httpEtag);
  h.set("cache-control", "public, max-age=31536000, immutable");
  h.set("accept-ranges", "bytes");
  h.set("x-content-type-options", "nosniff");
  if (!("body" in obj) || !obj.body) return new Response(null, { status: 304, headers: h });
  const r = obj.range as { offset?: number; length?: number; suffix?: number } | undefined;
  if (r && req.headers.has("range")) {
    const inicio = r.suffix != null ? obj.size - r.suffix : (r.offset ?? 0);
    const tam = r.suffix != null ? r.suffix : (r.length ?? obj.size - inicio);
    h.set("content-range", `bytes ${inicio}-${inicio + tam - 1}/${obj.size}`);
    h.set("content-length", String(tam));
    return new Response(obj.body, { status: 206, headers: h });
  }
  h.set("content-length", String(obj.size));
  return new Response(obj.body, { headers: h });
}
