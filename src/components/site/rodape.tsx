import Link from "next/link";
import type { ConfigSite } from "@/lib/hospedagem/config";
import { enderecoCompleto, linkWhatsApp } from "@/lib/contato";
import { formatarTelefone } from "@/lib/format";
import { IconeFacebook, IconeInstagram, IconeTiktok, IconeYoutube } from "../icones";

export function Rodape({ site, texto, politicas }: { site: ConfigSite; texto: string; politicas: { slug: string; titulo: string }[] }) {
  const wa = linkWhatsApp(site);
  const end = enderecoCompleto(site);
  const redes = [
    { href: site.instagram, rotulo: "Instagram", Icone: IconeInstagram },
    { href: site.facebook, rotulo: "Facebook", Icone: IconeFacebook },
    { href: site.youtube, rotulo: "YouTube", Icone: IconeYoutube },
    { href: site.tiktok, rotulo: "TikTok", Icone: IconeTiktok },
  ].filter((r) => /^https:\/\//.test(r.href));
  return (
    <footer className="mt-auto print:hidden" style={{ background: "var(--t-rodape)", color: "var(--t-rodape-texto)" }}>
      <div className="container-site grid gap-10 py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <p className="font-titulo text-2xl">{site.nome}</p>
          <p className="mt-2 max-w-md text-sm opacity-80">{texto || site.slogan}</p>
          {redes.length > 0 && (
            <ul className="mt-5 flex gap-3">
              {redes.map(({ href, rotulo, Icone }) => (
                <li key={rotulo}>
                  <a href={href} target="_blank" rel="noopener noreferrer" aria-label={rotulo} className="grid size-10 place-items-center rounded-full border border-current/30 hover:bg-white/10">
                    <Icone />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="text-sm">
          <p className="font-semibold uppercase tracking-wider opacity-70">Contato</p>
          <ul className="mt-3 space-y-2 opacity-90">
            {wa && <li><a className="hover:underline" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp {formatarTelefone(site.whatsapp)}</a></li>}
            {site.telefone && <li><a className="hover:underline" href={`tel:${site.telefone.replace(/\D/g, "")}`}>{formatarTelefone(site.telefone)}</a></li>}
            {site.email && <li><a className="hover:underline" href={`mailto:${site.email}`}>{site.email}</a></li>}
            {end && <li>{end}</li>}
            {site.horarioAtendimento && <li>Atendimento: {site.horarioAtendimento}</li>}
            {!wa && !site.telefone && !site.email && <li className="opacity-70">Canais de contato em breve.</li>}
          </ul>
        </div>
        <div className="text-sm">
          <p className="font-semibold uppercase tracking-wider opacity-70">Informações</p>
          <ul className="mt-3 space-y-2 opacity-90">
            <li><Link className="hover:underline" href="/minhas-reservas">Minhas reservas</Link></li>
            <li><Link className="hover:underline" href="/ajuda">Perguntas frequentes</Link></li>
            {politicas.map((p) => (
              <li key={p.slug}><Link className="hover:underline" href={`/politicas/${p.slug}`}>{p.titulo}</Link></li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-current/15">
        <div className="container-site flex flex-col gap-1 py-5 text-xs opacity-75 sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} {site.razaoSocial || site.nome}{site.cnpj ? ` · CNPJ ${site.cnpj}` : ""}{site.cadastur ? ` · Cadastur ${site.cadastur}` : ""}</p>
          <p>Pagamentos processados com segurança pelo Mercado Pago.</p>
        </div>
      </div>
    </footer>
  );
}
