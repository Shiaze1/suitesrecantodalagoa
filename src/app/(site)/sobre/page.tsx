import type { Metadata } from "next";
import { CabecalhoPagina } from "@/components/site/secao";
import { aparenciaAtual, midiasPorIds } from "@/lib/dados-site";
import { obterConfigSite } from "@/lib/db";
import { urlMidia } from "@/lib/midias";

export const metadata: Metadata = { title: "Sobre" };

export default async function Sobre() {
  const [{ ap }, site] = await Promise.all([aparenciaAtual(), obterConfigSite()]);
  const fotos = await midiasPorIds(ap.sobre.midias);
  return (
    <>
      <CabecalhoPagina titulo={ap.sobre.titulo || "Sobre nós"} descricao={site.slogan} />
      <div className="container-site grid gap-10 py-14 lg:grid-cols-2">
        <div className="space-y-4 whitespace-pre-line text-lg leading-relaxed">
          {ap.sobre.texto || <p className="text-suave">A história da {site.nomeCurto} será contada aqui em breve.</p>}
          {ap.sobre.proprietarios && <p className="text-base text-suave">{ap.sobre.proprietarios}</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {fotos.map((f, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={f.id} src={urlMidia(f.chave)} alt={f.alt} loading="lazy" className={`w-full rounded-[var(--raio)] object-cover ${i === 0 ? "col-span-2 aspect-video" : "aspect-square"}`} />
          ))}
        </div>
      </div>
    </>
  );
}
