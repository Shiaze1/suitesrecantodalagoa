import { EventoMeta } from "@/components/site/meta-pixel";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IconeCama, IconeComodidade, IconePessoas } from "@/components/icones";
import { FormBusca } from "@/components/site/form-busca";
import { Galeria } from "@/components/site/galeria";
import { suitesPublicas } from "@/lib/dados-site";
import { banco, obterConfigReservas } from "@/lib/db";
import { HORA_CHECKIN_FALLBACK, HORA_CHECKOUT_FALLBACK } from "@/lib/hospedagem/config";
import { hojeNoFuso } from "@/lib/hospedagem/datas";
import { formatarPreco, plural } from "@/lib/format";
import { urlMidia } from "@/lib/midias";
import { precoAPartirDe } from "@/lib/motor/cotacao";

async function suite(slug: string) {
  return (await suitesPublicas()).find((s) => s.slug === slug);
}

export async function generateMetadata({ params }: PageProps<"/suites/[slug]">): Promise<Metadata> {
  const s = await suite((await params).slug);
  if (!s) return { title: "Suíte não encontrada" };
  return { title: s.nome, description: s.descricaoCurta || `Conheça a ${s.nome} e reserve diretamente.`, openGraph: s.capa ? { images: [urlMidia(s.capa.chave)] } : undefined };
}

export default async function PaginaSuite({ params }: PageProps<"/suites/[slug]">) {
  const s = await suite((await params).slug);
  if (!s) notFound();
  const cfg = await obterConfigReservas();
  const aPartir = await precoAPartirDe(await banco(), s);
  const itens = s.fotos.map((m) => ({ id: m.id, src: urlMidia(m.chave), tipo: m.tipo, alt: m.alt || s.nome, legenda: m.legenda, poster: null, ilustrativa: m.ilustrativa, categoria: m.categoria }));
  const detalhes = [
    ["Capacidade", `até ${plural(s.capacidadeMax, "pessoa", "pessoas")} (${plural(s.adultosMax, "adulto", "adultos")}${s.criancasMax ? `, ${plural(s.criancasMax, "criança", "crianças")}` : ""})`],
    ["Camas", s.camas],
    ["Área", s.areaM2 ? `${s.areaM2} m²` : ""],
    ["Banheiro", s.banheiro],
    ["Vista", s.vista],
    ["Acessibilidade", s.acessibilidade],
    ["Estadia mínima", s.noitesMin > 1 ? `${s.noitesMin} noites` : ""],
    ["Entrada / saída", `a partir das ${s.checkinHora ?? cfg.horaCheckin ?? HORA_CHECKIN_FALLBACK} · até ${s.checkoutHora ?? cfg.horaCheckout ?? HORA_CHECKOUT_FALLBACK}${cfg.horaCheckin ? "" : " (horários a confirmar)"}`],
  ].filter(([, v]) => v);

  return (
    <div className="pt-24 sm:pt-28">
      <EventoMeta nome="ViewContent" dados={{ content_ids: [String(s.id)], content_name: s.nome, content_type: "product", currency: "BRL", ...(aPartir ? { value: aPartir / 100 } : {}) }} />
      <div className="container-site py-6">
        <nav aria-label="Trilha" className="text-sm text-suave"><Link href="/suites" className="link">Suítes</Link> / {s.nome}</nav>
        <h1 className="mt-3 text-4xl sm:text-5xl">{s.nome}</h1>
        <ul className="mt-3 flex flex-wrap gap-4 text-sm text-suave">
          <li className="flex items-center gap-1.5"><IconePessoas width={18} /> até {plural(s.capacidadeMax, "pessoa", "pessoas")}</li>
          {s.camas && <li className="flex items-center gap-1.5"><IconeCama width={18} /> {s.camas}</li>}
        </ul>
      </div>
      <div className="container-site">
        {itens.length ? <Galeria itens={itens} /> : <div className="grid aspect-[21/9] place-items-center rounded-[var(--raio)] text-suave" style={{ background: "var(--t-fundo2)" }}>Fotos desta acomodação em breve.</div>}
      </div>
      <div className="container-site grid gap-10 py-12 lg:grid-cols-[1fr_380px]">
        <div className="space-y-10">
          {s.descricao && <section><h2 className="text-2xl">Sobre a acomodação</h2><p className="mt-3 whitespace-pre-line leading-relaxed">{s.descricao}</p></section>}
          {s.comodidades.length > 0 && (
            <section>
              <h2 className="text-2xl">Comodidades</h2>
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {s.comodidades.map((c) => <li key={c.id} className="flex items-center gap-2 text-sm"><IconeComodidade nome={c.icone} width={20} style={{ color: "var(--t-primaria)" }} /> {c.nome}</li>)}
              </ul>
            </section>
          )}
          <section>
            <h2 className="text-2xl">Detalhes</h2>
            <dl className="mt-4 divide-y divide-borda border-y border-borda">
              {detalhes.map(([k, v]) => <div key={k} className="grid grid-cols-[150px_1fr] gap-3 py-3 text-sm"><dt className="text-suave">{k}</dt><dd>{v}</dd></div>)}
            </dl>
          </section>
          {s.regras && <section><h2 className="text-2xl">Regras da acomodação</h2><p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{s.regras}</p></section>}
          <p className="text-sm"><Link href="/politicas/cancelamento" className="link">Política de cancelamento</Link> · <Link href="/politicas/regras" className="link">Regras da hospedagem</Link></p>
        </div>
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="cartao p-5">
            {aPartir ? <p className="text-sm text-suave">a partir de <span className="block text-2xl font-semibold text-texto">{formatarPreco(aPartir)}<span className="text-sm font-normal text-suave"> /noite</span></span></p> : <p className="text-sm text-suave">Informe as datas para ver o valor.</p>}
            <div className="mt-4">
              {cfg.vendasAbertas && s.reservaDireta ? <FormBusca hoje={hojeNoFuso(cfg.fuso)} compacto destino={`/disponibilidade`} /> : <p className="text-sm">Reserva online indisponível para esta acomodação no momento. Fale conosco pelos canais de atendimento.</p>}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
