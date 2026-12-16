import Link from "next/link";
import type { SuitePublica } from "@/lib/dados-site";
import { formatarPreco, plural } from "@/lib/format";
import { urlMidia } from "@/lib/midias";
import { IconeCama, IconeComodidade, IconePessoas } from "../icones";

export function FotoSuite({ suite, className = "" }: { suite: SuitePublica; className?: string }) {
  return suite.capa ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={urlMidia(suite.capa.chave)} alt={suite.capa.alt || `Foto da ${suite.nome}`} loading="lazy" className={`h-full w-full object-cover ${className}`} />
  ) : (
    <div className={`grid h-full w-full place-items-center text-sm ${className}`} style={{ background: "linear-gradient(135deg, var(--t-superficie-forte), var(--t-fundo2))", color: "var(--t-texto-suave)" }}>
      Fotos em breve
    </div>
  );
}

export function CartaoSuite({ suite, aPartirDe, href }: { suite: SuitePublica; aPartirDe?: number | null; href?: string }) {
  return (
    <article className="cartao group flex flex-col overflow-hidden">
      <Link href={href ?? `/suites/${suite.slug}`} className="relative block aspect-[4/3] overflow-hidden" tabIndex={-1} aria-hidden>
        <FotoSuite suite={suite} className="transition duration-700 group-hover:scale-105" />
        {suite.capa?.ilustrativa && <span className="selo absolute left-3 top-3 bg-black/60 text-white">Imagem ilustrativa</span>}
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-2xl"><Link href={href ?? `/suites/${suite.slug}`} className="hover:underline">{suite.nome}</Link></h3>
        {suite.descricaoCurta && <p className="mt-2 line-clamp-3 text-sm text-suave">{suite.descricaoCurta}</p>}
        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-suave">
          <li className="flex items-center gap-1.5"><IconePessoas width={18} /> Até {plural(suite.capacidadeMax, "pessoa", "pessoas")}</li>
          {suite.camas && <li className="flex items-center gap-1.5"><IconeCama width={18} /> {suite.camas}</li>}
          {suite.comodidades.slice(0, 3).map((c) => (
            <li key={c.id} className="flex items-center gap-1.5"><IconeComodidade nome={c.icone} width={18} /> {c.nome}</li>
          ))}
        </ul>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          {aPartirDe ? (
            <p className="text-sm text-suave">a partir de<span className="block text-xl font-semibold text-texto">{formatarPreco(aPartirDe)}<span className="text-sm font-normal text-suave"> /noite</span></span></p>
          ) : (
            <p className="text-sm text-suave">Consulte valores para suas datas</p>
          )}
          <Link href={href ?? `/suites/${suite.slug}`} className="botao-contorno shrink-0">Ver detalhes</Link>
        </div>
      </div>
    </article>
  );
}
