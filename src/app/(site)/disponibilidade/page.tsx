import { EventoMeta } from "@/components/site/meta-pixel";
import type { Metadata } from "next";
import Link from "next/link";
import { FotoSuite } from "@/components/site/cartao-suite";
import { FormBusca } from "@/components/site/form-busca";
import { CabecalhoPagina } from "@/components/site/secao";
import { linkWhatsApp } from "@/lib/contato";
import { suitesPublicas } from "@/lib/dados-site";
import { banco, obterConfigReservas, obterConfigSite } from "@/lib/db";
import { formatarDataLonga, hojeNoFuso } from "@/lib/hospedagem/datas";
import { formatarPreco, plural } from "@/lib/format";
import { buscar } from "@/lib/motor/cotacao";
import { escreverUnidade, lerBusca } from "@/lib/pedido";

export const metadata: Metadata = { title: "Disponibilidade", robots: { index: false } };

export default async function Disponibilidade({ searchParams }: PageProps<"/disponibilidade">) {
  const sp = await searchParams;
  const b = lerBusca(sp);
  const [cfg, site, suites] = await Promise.all([obterConfigReservas(), obterConfigSite(), suitesPublicas()]);
  const hoje = hojeNoFuso(cfg.fuso);
  const wa = linkWhatsApp(site);
  const itens = b.valida && cfg.vendasAbertas ? await buscar(await banco(), { checkin: b.checkin!, checkout: b.checkout!, adultos: b.adultos!, idadesCriancas: b.idades! }) : [];
  const disponiveis = itens.filter((i) => i.disponivel);
  const pessoas = (b.adultos ?? 0) + (b.idades?.length ?? 0);

  return (
    <>
      {b.valida && (
        <EventoMeta nome="Search" dados={{ search_string: `${b.checkin} a ${b.checkout}`, checkin_date: b.checkin, checkout_date: b.checkout, num_adults: b.adultos, num_children: b.idades?.length ?? 0, content_type: "product", currency: "BRL" }} />
      )}
      <CabecalhoPagina titulo="Consultar disponibilidade" descricao={b.valida ? `${formatarDataLonga(b.checkin!)} → ${formatarDataLonga(b.checkout!)} · ${plural(pessoas, "hóspede", "hóspedes")}` : "Escolha as datas e o número de hóspedes."}>
        <div className="mt-6">
          {cfg.vendasAbertas ? <FormBusca hoje={hoje} inicial={{ checkin: b.checkin, checkout: b.checkout, adultos: b.adultos, idades: b.idades }} /> : (
            <div className="cartao p-5"><p className="font-semibold">As reservas online serão abertas em breve.</p>{wa && <p className="mt-1 text-sm"><a className="link" href={wa}>Consulte datas pelo WhatsApp</a>.</p>}</div>
          )}
        </div>
      </CabecalhoPagina>
      {b.valida && cfg.vendasAbertas && (
        <div className="container-site py-12">
          <p aria-live="polite" className="mb-6 text-suave">
            {disponiveis.length ? `${plural(disponiveis.length, "acomodação disponível", "acomodações disponíveis")} para o período.` : "Nenhuma acomodação disponível com esses critérios."}
          </p>
          <ul className="space-y-5">
            {itens.map((i) => {
              const s = suites.find((x) => x.id === i.suite.id);
              if (!s) return null;
              const reservar = `/reserva/nova?${new URLSearchParams({ checkin: b.checkin!, checkout: b.checkout!, u: escreverUnidade({ suiteId: s.id, adultos: b.adultos!, idadesCriancas: b.idades! }) })}`;
              return (
                <li key={s.id} className={`cartao grid overflow-hidden sm:grid-cols-[280px_1fr] ${i.disponivel ? "" : "opacity-70"}`}>
                  <div className="aspect-[4/3] sm:aspect-auto"><FotoSuite suite={s} /></div>
                  <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h2 className="text-2xl"><Link href={`/suites/${s.slug}`} className="hover:underline">{s.nome}</Link></h2>
                      {s.descricaoCurta && <p className="mt-1 line-clamp-2 text-sm text-suave">{s.descricaoCurta}</p>}
                      <p className="mt-2 text-sm text-suave">Até {plural(s.capacidadeMax, "pessoa", "pessoas")}{s.camas ? ` · ${s.camas}` : ""}</p>
                      {!i.disponivel && <p className="mt-2 text-sm font-medium text-red-700">{i.motivo}</p>}
                    </div>
                    {i.disponivel && i.total != null && (
                      <div className="text-left sm:text-right">
                        <p className="text-sm text-suave">{formatarPreco(i.mediaNoite!)} /noite (média)</p>
                        <p className="text-2xl font-semibold">{formatarPreco(i.total)}</p>
                        <p className="text-xs text-suave">diárias do período; taxas e descontos no próximo passo</p>
                        <Link href={reservar} className="botao-destaque mt-3">Reservar</Link>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {!disponiveis.length && (
            <div className="cartao mt-8 p-6">
              <p className="font-semibold">Sugestões</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                <li>Tente outras datas ou um período com mais noites (algumas datas exigem estadia mínima).</li>
                <li>Para grupos maiores que a capacidade de uma suíte, fale conosco para reservar mais de uma acomodação.</li>
                {wa && <li><a className="link" href={wa}>Fale com o atendimento pelo WhatsApp</a>.</li>}
              </ul>
            </div>
          )}
        </div>
      )}
    </>
  );
}
