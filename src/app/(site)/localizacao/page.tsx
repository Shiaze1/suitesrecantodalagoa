import type { Metadata } from "next";
import { CabecalhoPagina } from "@/components/site/secao";
import { enderecoCompleto } from "@/lib/contato";
import { pontosPublicos } from "@/lib/dados-site";
import { obterConfigSite } from "@/lib/db";

export const metadata: Metadata = { title: "Localização" };

export default async function Localizacao() {
  const [site, pontos] = await Promise.all([obterConfigSite(), pontosPublicos()]);
  const end = enderecoCompleto(site);
  const temCoord = site.latitude != null && site.longitude != null && !site.ocultarCoordenadas;
  const destino = temCoord ? `${site.latitude},${site.longitude}` : end;
  return (
    <>
      <CabecalhoPagina titulo="Localização" descricao={end || "Endereço a confirmar."} />
      <div className="container-site grid gap-8 py-14 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {destino ? (
            <div className="flex flex-wrap gap-3">
              <a className="botao" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destino)}`}>Abrir no Google Maps</a>
              <a className="botao-contorno" target="_blank" rel="noopener noreferrer" href={`https://waze.com/ul?q=${encodeURIComponent(destino)}${temCoord ? `&ll=${destino}` : ""}&navigate=yes`}>Abrir no Waze</a>
            </div>
          ) : (
            <p className="text-suave">O endereço completo será informado em breve. Em caso de dúvida, fale com a equipe.</p>
          )}
          {site.orientacoesChegada && <section><h2 className="text-2xl">Como chegar</h2><p className="mt-2 whitespace-pre-line">{site.orientacoesChegada}</p></section>}
          {site.estacionamento && <section><h2 className="text-2xl">Estacionamento</h2><p className="mt-2 whitespace-pre-line">{site.estacionamento}</p></section>}
          {site.instrucoesEspeciais && <section><h2 className="text-2xl">Instruções</h2><p className="mt-2 whitespace-pre-line">{site.instrucoesEspeciais}</p></section>}
        </div>
        {pontos.length > 0 && (
          <aside className="cartao p-5">
            <h2 className="text-xl">Pontos próximos</h2>
            <ul className="mt-3 space-y-3 text-sm">
              {pontos.map((p) => <li key={p.id}><strong>{p.nome}</strong><span className="block text-suave">{[p.tipo, p.distanciaKm != null ? `${p.distanciaKm} km` : "", p.tempoMin != null ? `${p.tempoMin} min` : ""].filter(Boolean).join(" · ")}</span></li>)}
            </ul>
          </aside>
        )}
      </div>
    </>
  );
}
