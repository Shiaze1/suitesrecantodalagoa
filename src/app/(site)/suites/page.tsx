import type { Metadata } from "next";
import { CartaoSuite } from "@/components/site/cartao-suite";
import { CabecalhoPagina } from "@/components/site/secao";
import { suitesPublicas } from "@/lib/dados-site";
import { banco } from "@/lib/db";
import { precoAPartirDe } from "@/lib/motor/cotacao";

export const metadata: Metadata = { title: "Suítes", description: "Conheça as acomodações da Pepe Suítes — Recanto da Lagoa e reserve diretamente." };

export default async function Suites() {
  const suites = await suitesPublicas();
  const db = await banco();
  const precos = await Promise.all(suites.map((s) => precoAPartirDe(db, s)));
  return (
    <>
      <CabecalhoPagina titulo="Nossas suítes" descricao="Escolha a acomodação ideal e consulte a disponibilidade para as suas datas." />
      <div className="container-site py-14">
        {suites.length ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {suites.map((s, i) => <CartaoSuite key={s.id} suite={s} aPartirDe={precos[i]} />)}
          </div>
        ) : (
          <p className="text-suave">As acomodações estão sendo cadastradas e serão apresentadas aqui em breve.</p>
        )}
      </div>
    </>
  );
}
