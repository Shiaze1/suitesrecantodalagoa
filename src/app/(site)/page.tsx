import Link from "next/link";
import { CartaoSuite } from "@/components/site/cartao-suite";
import { FormBusca } from "@/components/site/form-busca";
import { Galeria } from "@/components/site/galeria";
import { Hero } from "@/components/site/hero";
import { HeroInicio } from "@/components/site/hero-inicio";
import { SelosConfianca } from "@/components/site/selos-confianca";
import { Secao } from "@/components/site/secao";
import { IconeComodidade, IconeEstrela, IconeInstagram, IconeLocal } from "@/components/icones";
import { enderecoCompleto, linkWhatsApp } from "@/lib/contato";
import { aparenciaAtual, marcaPublica, depoimentosPublicos, listarComodidades, midiasPorIds, pacotesPublicos, pontosPublicos, suitesPublicas } from "@/lib/dados-site";
import { banco, obterConfigReservas, obterConfigSite } from "@/lib/db";
import { itensGaleria } from "@/lib/galeria";
import { formatarDataCurta, hojeNoFuso } from "@/lib/hospedagem/datas";
import { urlMidia } from "@/lib/midias";
import { precoAPartirDe } from "@/lib/motor/cotacao";
import { enderecoSite } from "@/lib/env";

export default async function Inicio() {
  const [{ ap }, site, cfg, suites] = await Promise.all([aparenciaAtual(), obterConfigSite(), obterConfigReservas(), suitesPublicas()]);
  const hoje = hojeNoFuso(cfg.fuso);
  const ativas = new Set(ap.secoes.filter((s) => s.ativo).map((s) => s.id));
  const db = await banco();
  const classico = !ap.marca.ativo;
  const [marca, heroMidias, mobile, video, poster, precos, comodidades, galeria, pacotes, pontos, depoimentos, fotosSobre, postsMidias, base] = await Promise.all([
    ap.marca.ativo ? marcaPublica(ap.marca) : null,
    classico ? midiasPorIds(ap.hero.midias) : [],
    classico && ap.hero.midiaMobile ? midiasPorIds([ap.hero.midiaMobile]) : [],
    classico && ap.hero.video ? midiasPorIds([ap.hero.video]) : [],
    classico && ap.hero.poster ? midiasPorIds([ap.hero.poster]) : [],
    ativas.has("suites") || ap.marca.ativo ? Promise.all(suites.map((s) => precoAPartirDe(db, s))) : [],
    ativas.has("comodidades") ? listarComodidades(true) : [],
    ativas.has("galeria") ? itensGaleria() : [],
    ativas.has("pacotes") ? pacotesPublicos(hoje) : [],
    ativas.has("regiao") ? pontosPublicos() : [],
    ativas.has("depoimentos") ? depoimentosPublicos() : [],
    ativas.has("sobre") ? midiasPorIds(ap.sobre.midias) : [],
    ativas.has("instagram") ? midiasPorIds(ap.instagramPosts.map((p) => p.midia)) : [],
    enderecoSite(),
  ]);
  const wa = linkWhatsApp(site);
  const end = enderecoCompleto(site);
  const destaque = suites.filter((s) => s.destaque).length ? suites.filter((s) => s.destaque) : suites;

  // Dados estruturados (Schema.org) apenas com informações reais cadastradas.
  const ld = {
    "@context": "https://schema.org",
    "@type": "LodgingBusiness",
    name: site.nome,
    url: base,
    sameAs: [site.instagram, site.facebook, site.youtube, site.tiktok].filter((x) => /^https:\/\//.test(x)),
    ...(site.telefone || site.whatsapp ? { telephone: site.telefone || site.whatsapp } : {}),
    ...(site.email ? { email: site.email } : {}),
    ...(site.cidade ? { address: { "@type": "PostalAddress", streetAddress: site.endereco || undefined, addressLocality: site.cidade, addressRegion: site.uf || undefined, postalCode: site.cep || undefined, addressCountry: "BR" } } : {}),
    ...(site.latitude != null && site.longitude != null && !site.ocultarCoordenadas ? { geo: { "@type": "GeoCoordinates", latitude: site.latitude, longitude: site.longitude } } : {}),
  };

  const secao = (id: string) => ap.secoes.find((s) => s.id === id)!;
  const blocos: Record<string, React.ReactNode> = {
    suites: (
      <Secao key="suites" id="suites" titulo={secao("suites").titulo} descricao={secao("suites").descricao} espaco={secao("suites").espaco}>
        {destaque.length ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {destaque.slice(0, 6).map((s) => <CartaoSuite key={s.id} suite={s} aPartirDe={precos[suites.indexOf(s)]} />)}
          </div>
        ) : (
          <p className="text-suave">As acomodações serão apresentadas aqui em breve. {wa ? <a className="link" href={wa}>Fale conosco pelo WhatsApp.</a> : null}</p>
        )}
        {suites.length > 0 && <p className="mt-8"><Link href="/suites" className="link font-semibold">Ver todas as suítes →</Link></p>}
      </Secao>
    ),
    sobre: (ap.sobre.texto || fotosSobre.length > 0) && (
      <Secao key="sobre" id="sobre" titulo={ap.sobre.titulo || secao("sobre").titulo} espaco={secao("sobre").espaco} alternada>
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div className="space-y-4 whitespace-pre-line text-lg leading-relaxed">{ap.sobre.texto}</div>
          {fotosSobre[0] && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={urlMidia(fotosSobre[0].chave)} alt={fotosSobre[0].alt} loading="lazy" className="aspect-[4/3] w-full rounded-[var(--raio)] object-cover" />
          )}
        </div>
        <p className="mt-6"><Link href="/sobre" className="link font-semibold">Conheça nossa história →</Link></p>
      </Secao>
    ),
    comodidades: comodidades.length > 0 && (
      <Secao key="comodidades" id="comodidades" titulo={secao("comodidades").titulo} descricao={secao("comodidades").descricao} espaco={secao("comodidades").espaco}>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {comodidades.map((c) => (
            <li key={c.id} className="cartao flex flex-col items-center gap-3 p-5 text-center">
              <span className="grid size-12 place-items-center rounded-full" style={{ background: "var(--t-fundo2)", color: "var(--t-primaria)" }}><IconeComodidade nome={c.icone} width={24} height={24} /></span>
              <span className="text-sm font-medium">{c.nome}</span>
            </li>
          ))}
        </ul>
      </Secao>
    ),
    galeria: galeria.length > 0 && (
      <Secao key="galeria" id="galeria" titulo={secao("galeria").titulo} descricao={secao("galeria").descricao} espaco={secao("galeria").espaco} alternada>
        <Galeria itens={galeria.slice(0, 8)} />
        <p className="mt-8"><Link href="/galeria" className="link font-semibold">Ver galeria completa →</Link></p>
      </Secao>
    ),
    pacotes: pacotes.length > 0 && (
      <Secao key="pacotes" id="pacotes" titulo={secao("pacotes").titulo} descricao={secao("pacotes").descricao} espaco={secao("pacotes").espaco}>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {pacotes.map((p) => (
            <article key={p.id} className="cartao p-6">
              <p className="selo" style={{ background: "var(--t-fundo2)" }}>{formatarDataCurta(p.inicio)} – {formatarDataCurta(p.fim)}</p>
              <h3 className="mt-3 text-2xl">{p.nome}</h3>
              {p.descricao && <p className="mt-2 text-sm text-suave">{p.descricao}</p>}
              {p.noitesMin && <p className="mt-2 text-sm">Estadia mínima: {p.noitesMin} noite(s)</p>}
              <Link href={`/disponibilidade?checkin=${p.inicio > hoje ? p.inicio : hoje}`} className="botao-contorno mt-4">Consultar datas</Link>
            </article>
          ))}
        </div>
      </Secao>
    ),
    regiao: pontos.length > 0 && (
      <Secao key="regiao" id="regiao" titulo={secao("regiao").titulo} descricao={secao("regiao").descricao} espaco={secao("regiao").espaco} alternada>
        <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {pontos.map((p) => (
            <li key={p.id} className="cartao overflow-hidden">
              {p.midiaChave && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={urlMidia(p.midiaChave)} alt="" loading="lazy" className="aspect-video w-full object-cover" />
              )}
              <div className="p-5">
                <h3 className="text-xl">{p.nome}</h3>
                <p className="mt-1 text-sm text-suave">{[p.tipo, p.distanciaKm != null ? `${p.distanciaKm} km` : "", p.tempoMin != null ? `${p.tempoMin} min` : ""].filter(Boolean).join(" · ")}</p>
                {p.descricao && <p className="mt-2 text-sm">{p.descricao}</p>}
              </div>
            </li>
          ))}
        </ul>
      </Secao>
    ),
    localizacao: (end || site.cidade) && (
      <Secao key="localizacao" id="localizacao" titulo={secao("localizacao").titulo} descricao={secao("localizacao").descricao} espaco={secao("localizacao").espaco}>
        <div className="cartao flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-3 text-lg"><IconeLocal className="mt-1 shrink-0" /> {end || site.cidade}</p>
          <Link href="/localizacao" className="botao">Ver como chegar</Link>
        </div>
      </Secao>
    ),
    depoimentos: depoimentos.length > 0 && (
      <Secao key="depoimentos" id="depoimentos" titulo={secao("depoimentos").titulo} descricao={secao("depoimentos").descricao} espaco={secao("depoimentos").espaco} alternada>
        <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {depoimentos.slice(0, 6).map((d) => (
            <li key={d.id} className="cartao p-6">
              {d.nota != null && <p className="flex gap-0.5" aria-label={`Nota ${d.nota} de 5`} style={{ color: "var(--t-destaque)" }}>{Array.from({ length: Math.round(d.nota) }, (_, i) => <IconeEstrela key={i} width={16} />)}</p>}
              <blockquote className="mt-3 text-base leading-relaxed">“{d.texto}”</blockquote>
              <p className="mt-4 text-sm font-semibold">{d.nome}<span className="font-normal text-suave">{d.origem ? ` · ${d.origem}` : ""}</span></p>
            </li>
          ))}
        </ul>
      </Secao>
    ),
    instagram: /^https:\/\//.test(site.instagram) && (
      <Secao key="instagram" id="instagram" titulo={secao("instagram").titulo} descricao={secao("instagram").descricao || "Novidades, fotos e temporadas no nosso perfil oficial."} espaco={secao("instagram").espaco}>
        {postsMidias.length > 0 && (
          <ul className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {ap.instagramPosts.map((p) => {
              const m = postsMidias.find((x) => x.id === p.midia);
              return m ? (
                <li key={p.midia}>
                  <a href={/^https:\/\/(www\.)?instagram\.com\//.test(p.link) ? p.link : site.instagram} target="_blank" rel="noopener noreferrer" className="block aspect-square overflow-hidden rounded-[var(--raio)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={urlMidia(m.chave)} alt={p.legenda || m.alt} loading="lazy" className="h-full w-full object-cover transition hover:scale-105" />
                  </a>
                </li>
              ) : null;
            })}
          </ul>
        )}
        <a href={site.instagram} target="_blank" rel="noopener noreferrer" className="botao-contorno"><IconeInstagram /> Seguir no Instagram</a>
      </Secao>
    ),
    cta: (
      <section key="cta" className="py-20 text-center" style={{ background: "var(--t-primaria-forte)", color: "var(--t-primaria-contraste)" }}>
        <div className="container-site max-w-3xl">
          <h2 className="text-3xl sm:text-4xl">{ap.cta.titulo}</h2>
          {ap.cta.texto && <p className="mt-4 text-lg opacity-90">{ap.cta.texto}</p>}
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/disponibilidade" className="botao-destaque">{ap.cta.botao}</Link>
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="botao-contorno border-current">Falar no WhatsApp</a>}
          </div>
        </div>
      </section>
    ),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      {marca ? <HeroInicio m={marca} suites={suites} precos={precos} /> : (
        <Hero
          tipo={ap.hero.tipo}
          imagens={heroMidias.map((m) => ({ src: urlMidia(m.chave), alt: m.alt }))}
          imagemMobile={mobile[0] ? urlMidia(mobile[0].chave) : null}
          video={video[0] ? urlMidia(video[0].chave) : null}
          poster={poster[0] ? urlMidia(poster[0].chave) : null}
          transicaoSeg={ap.hero.transicaoSeg}
          escurecimento={ap.hero.escurecimento}
          desfoque={ap.hero.desfoque}
          posicao={ap.hero.posicao}
          altura={ap.hero.altura}
        >
          <div className="max-w-3xl surgir">
            <p className="text-sm uppercase tracking-[0.3em] opacity-90">{site.nome}</p>
            <h1 className="mt-4 text-4xl leading-tight sm:text-6xl">{ap.hero.titulo}</h1>
            <p className="mt-5 max-w-2xl text-lg opacity-90 sm:text-xl">{ap.hero.subtitulo}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#busca" className="botao-destaque">{ap.hero.botaoPrincipal}</a>
              <Link href="/suites" className="botao-contorno border-white text-white hover:bg-white/10">{ap.hero.botaoSecundario}</Link>
            </div>
          </div>
        </Hero>
      )}
        <div id="busca" className={`container-site scroll-mt-28 text-texto ${marca ? "relative z-20 -mt-20" : "max-w-5xl pt-10"}`}>
          {cfg.vendasAbertas ? (
            <FormBusca hoje={hoje} />
          ) : (
            <div className="cartao p-5 text-sm">
              <p className="font-semibold">As reservas online serão abertas em breve.</p>
              <p className="mt-1 text-suave">{wa ? <>Enquanto isso, <a href={wa} className="link">consulte datas pelo WhatsApp</a>.</> : "Acompanhe nosso Instagram para novidades."}</p>
            </div>
          )}
        </div>
      {marca && <SelosConfianca whatsapp={site.whatsapp} linkWhatsApp={wa} />}
      {ap.secoes.filter((s) => s.ativo).map((s) => blocos[s.id] || null)}
    </>
  );
}
