import Link from "next/link";
import { BotaoWhatsApp } from "@/components/site/botao-whatsapp";
import { Cabecalho } from "@/components/site/cabecalho";
import { Rodape } from "@/components/site/rodape";
import { linkWhatsApp } from "@/lib/contato";
import { aparenciaAtual, politicasPublicadas } from "@/lib/dados-site";
import { obterConfigSite } from "@/lib/db";
import { urlMidia } from "@/lib/midias";

export default async function LayoutSite({ children }: LayoutProps<"/">) {
  const [site, { ap, previa }, politicas] = await Promise.all([obterConfigSite(), aparenciaAtual(), politicasPublicadas()]);
  const wa = linkWhatsApp(site);
  const temHero = ap.cabecalhoTransparente;
  return (
    <>
      {previa && (
        <div role="status" className="fixed inset-x-0 bottom-0 z-50 flex items-center justify-center gap-3 bg-amber-500 px-4 py-2 text-sm font-semibold text-black print:hidden">
          Você está vendo a PRÉVIA (rascunho) da aparência. Visitantes veem a versão publicada.
          <Link href="/admin/aparencia/previa?sair=1" className="underline">Sair da prévia</Link>
        </div>
      )}
      <Cabecalho nome={site.nome} slogan={site.slogan} logo={site.logo ? urlMidia(site.logo) : null} transparente={temHero} />
      {!site.publicado && (
        <div className="fixed inset-x-0 top-16 z-30 bg-black/75 px-4 py-1.5 text-center text-xs text-white sm:top-20 print:hidden">
          Site em preparação: informações, fotos e condições ainda estão sendo confirmadas pelo estabelecimento.
        </div>
      )}
      <main id="conteudo" className="flex-1">{children}</main>
      <Rodape site={site} texto={ap.rodapeTexto} politicas={politicas.map((p) => ({ slug: p.slug, titulo: p.titulo }))} />
      {wa && site.whatsappFlutuante && <BotaoWhatsApp link={wa} />}
    </>
  );
}
