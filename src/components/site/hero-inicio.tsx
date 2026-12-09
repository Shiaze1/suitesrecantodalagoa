import Link from "next/link";
import type { SuitePublica } from "@/lib/dados-site";
import { formatarPreco, plural } from "@/lib/format";
import { urlMidia } from "@/lib/midias";
import { IconeCheck } from "../icones";
import type { MarcaPublica } from "./cabecalho-inicio";
import { FundoTopo } from "./fundo-topo";

// Topo da página inicial: foto(s) de fundo em rotação e, por cima, o "painel" com etiqueta, título,
// texto, destaques e o quadro das suítes. Tudo vem da Aparência (painel); as suítes vêm do cadastro.
export function HeroInicio({ m, suites, precos }: { m: MarcaPublica; suites: SuitePublica[]; precos: (number | null | undefined)[] }) {
  const lista = suites.slice(0, 4);
  return (
    <section className="relative overflow-hidden text-white [mask-image:linear-gradient(to_bottom,black_66%,rgb(0_0_0/.55)_84%,transparent)]">
      <FundoTopo fotos={m.fotosUrl} />
      <div className={`container-site relative grid grid-cols-[minmax(0,1fr)] gap-8 pt-12 pb-32 md:pt-16 ${m.mostrarSuites ? "lg:grid-cols-[minmax(0,1fr)_420px] lg:items-center" : ""}`}>
        <div style={{ textShadow: "0 1px 10px rgba(0,0,0,.35)" }}>
          {m.selo && <p className="entrar inline-flex rounded-full bg-white/10 px-3 py-1 text-sm font-medium ring-1 ring-white/20 backdrop-blur-sm">{m.selo}</p>}
          <h1 className="entrar mt-4 max-w-2xl text-4xl leading-[1.08] text-balance [--i:1] md:text-6xl">{m.titulo || m.nome}</h1>
          {m.texto && <p className="entrar mt-4 max-w-xl text-lg text-white/90 [--i:2]">{m.texto}</p>}
          {m.destaques.length > 0 && (
            <ul className="entrar mt-6 flex flex-wrap gap-2 text-sm [--i:3]" aria-label="Destaques">
              {m.destaques.map((s) => (
                <li key={s} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 ring-1 ring-white/20 backdrop-blur-sm">
                  <IconeCheck width={14} height={14} strokeWidth={3} style={{ color: m.corDestaque }} /> {s}
                </li>
              ))}
            </ul>
          )}
        </div>
        {m.mostrarSuites && (
          <aside className="entrar min-w-0 rounded-2xl bg-black/25 p-4 ring-1 ring-white/15 backdrop-blur-md [--i:3]" aria-labelledby="titulo-quadro-suites">
            <h2 id="titulo-quadro-suites" className="flex items-center justify-between gap-2 px-1 text-sm font-semibold" style={{ fontFamily: "var(--font-sans)", letterSpacing: 0 }}>
              Nossas suítes
              <span className="text-xs font-normal text-white/85">diárias a partir de</span>
            </h2>
            {lista.length === 0 ? (
              <p className="mt-3 rounded-xl bg-white/5 p-4 text-sm text-white/90">As suítes serão apresentadas aqui em breve. Use a busca abaixo para consultar datas.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {lista.map((s) => {
                  const preco = precos[suites.indexOf(s)];
                  return (
                    <li key={s.id}>
                      <Link href={`/suites/${s.slug}`} className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2.5 ring-1 ring-white/10 transition hover:bg-white/15">
                        <span className="size-12 shrink-0 overflow-hidden rounded-lg bg-white/10">
                          {s.capa && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={urlMidia(s.capa.chave)} alt="" loading="lazy" className="size-full object-cover" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{s.nome}</span>
                          <span className="block truncate text-xs text-white/85">Até {plural(s.capacidadeMax, "pessoa", "pessoas")}</span>
                        </span>
                        <span className="shrink-0 text-right">
                          {preco ? (
                            <>
                              <span className="block font-bold tabular-nums">{formatarPreco(preco)}</span>
                              <span className="block text-[11px] text-white/85">por noite</span>
                            </>
                          ) : (
                            <span className="block text-xs text-white/85">Consulte</span>
                          )}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>
        )}
      </div>
    </section>
  );
}
