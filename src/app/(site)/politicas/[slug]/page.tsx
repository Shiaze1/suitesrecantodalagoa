import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CabecalhoPagina } from "@/components/site/secao";
import { politicaPublicada, POLITICAS } from "@/lib/dados-site";
import { formatarDataHora } from "@/lib/format";

export async function generateMetadata({ params }: PageProps<"/politicas/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: POLITICAS[slug as keyof typeof POLITICAS] ?? "Política" };
}

export default async function Politica({ params }: PageProps<"/politicas/[slug]">) {
  const { slug } = await params;
  if (!(slug in POLITICAS)) notFound();
  const p = await politicaPublicada(slug);
  return (
    <>
      <CabecalhoPagina titulo={p?.titulo ?? POLITICAS[slug as keyof typeof POLITICAS]} descricao={p ? `Versão ${p.versao}${p.publicadaEm ? ` · publicada em ${formatarDataHora(p.publicadaEm)}` : ""}` : undefined} />
      <div className="container-site max-w-3xl py-12">
        {p ? <div className="whitespace-pre-line leading-relaxed">{p.conteudo}</div> : <p className="text-suave">Este documento está em elaboração pelo estabelecimento. Em caso de dúvida, fale com a equipe antes de reservar.</p>}
      </div>
    </>
  );
}
