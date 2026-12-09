import type { Metadata } from "next";
import { IconeInstagram, IconeWhatsapp } from "@/components/icones";
import { CabecalhoPagina } from "@/components/site/secao";
import { enderecoCompleto, linkWhatsApp } from "@/lib/contato";
import { obterConfigSite } from "@/lib/db";
import { formatarTelefone } from "@/lib/format";

export const metadata: Metadata = { title: "Contato" };

export default async function Contato() {
  const site = await obterConfigSite();
  const wa = linkWhatsApp(site);
  const canais = [
    wa && { titulo: "WhatsApp", texto: formatarTelefone(site.whatsapp), href: wa, Icone: IconeWhatsapp },
    /^https:\/\//.test(site.instagram) && { titulo: "Instagram", texto: "@" + site.instagram.replace(/\/+$/, "").split("/").pop(), href: site.instagram, Icone: IconeInstagram },
  ].filter(Boolean) as { titulo: string; texto: string; href: string; Icone: typeof IconeWhatsapp }[];
  return (
    <>
      <CabecalhoPagina titulo="Contato" descricao={site.horarioAtendimento ? `Atendimento: ${site.horarioAtendimento}` : "Fale com a nossa equipe."} />
      <div className="container-site grid gap-5 py-14 sm:grid-cols-2 lg:grid-cols-3">
        {canais.map(({ titulo, texto, href, Icone }) => (
          <a key={titulo} href={href} target="_blank" rel="noopener noreferrer" className="cartao flex items-center gap-4 p-6 hover:-translate-y-0.5 transition">
            <Icone width={32} height={32} style={{ color: "var(--t-primaria)" }} /><span><span className="block font-semibold">{titulo}</span><span className="text-sm text-suave">{texto}</span></span>
          </a>
        ))}
        {site.telefone && <a href={`tel:${site.telefone.replace(/\D/g, "")}`} className="cartao p-6"><span className="block font-semibold">Telefone</span><span className="text-sm text-suave">{formatarTelefone(site.telefone)}</span></a>}
        {site.email && <a href={`mailto:${site.email}`} className="cartao p-6"><span className="block font-semibold">E-mail</span><span className="text-sm text-suave">{site.email}</span></a>}
        {enderecoCompleto(site) && <div className="cartao p-6"><span className="block font-semibold">Endereço</span><span className="text-sm text-suave">{enderecoCompleto(site)}</span></div>}
      </div>
    </>
  );
}
