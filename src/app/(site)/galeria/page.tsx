import type { Metadata } from "next";
import { Galeria } from "@/components/site/galeria";
import { CabecalhoPagina } from "@/components/site/secao";
import { itensGaleria } from "@/lib/galeria";

export const metadata: Metadata = { title: "Galeria" };

export default async function PaginaGaleria() {
  const itens = await itensGaleria();
  const categorias = [...new Set(itens.map((i) => i.categoria))];
  return (
    <>
      <CabecalhoPagina titulo="Galeria" descricao="Fotos e vídeos das acomodações e do espaço." />
      <div className="container-site py-14"><Galeria itens={itens} categorias={categorias} /></div>
    </>
  );
}
