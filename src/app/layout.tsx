import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter, Manrope, Playfair_Display } from "next/font/google";
import { aparenciaAtual as aparencia } from "@/lib/dados-site";
import { obterConfigSite } from "@/lib/db";
import { enderecoSite } from "@/lib/env";
import { cssDosTokens, temaPorId, tokensComPersonalizacao } from "@/lib/temas";
import "./globals.css";

// Conteúdo vem do D1 a cada requisição (aparência, suítes, preços); nada é pré-gerado no build.
export const dynamic = "force-dynamic";

const playfair = Playfair_Display({ variable: "--fonte-playfair", subsets: ["latin"], display: "swap" });
const cormorant = Cormorant_Garamond({ variable: "--fonte-cormorant", subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap" });
const inter = Inter({ variable: "--fonte-inter", subsets: ["latin"], display: "swap" });
const manrope = Manrope({ variable: "--fonte-manrope", subsets: ["latin"], display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const [site, base] = await Promise.all([obterConfigSite(), enderecoSite()]);
  return {
    metadataBase: new URL(base),
    title: { default: `${site.nome} — ${site.slogan}`, template: `%s · ${site.nomeCurto}` },
    description: `${site.nome}: hospedagem com reserva direta. ${site.slogan}`,
    applicationName: site.nomeCurto,
    icons: site.favicon ? { icon: `/midia/${site.favicon}` } : { icon: "/icone.svg" },
    openGraph: { type: "website", locale: "pt_BR", siteName: site.nome },
    // Enquanto o proprietário não publicar o site, os buscadores não indexam.
    robots: site.publicado ? undefined : { index: false, follow: false },
    verification: site.searchConsole ? { google: site.searchConsole } : undefined,
  };
}

export async function generateViewport(): Promise<Viewport> {
  const { ap } = await aparencia();
  const { tokens } = tokensComPersonalizacao(temaPorId(ap.tema), ap.cores);
  return { themeColor: tokens.cabecalho };
}

const FONTES = { playfair: "var(--fonte-playfair)", cormorant: "var(--fonte-cormorant)", inter: "var(--fonte-inter)", manrope: "var(--fonte-manrope)" } as const;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { ap } = await aparencia();
  const tema = temaPorId(ap.tema);
  const { tokens } = tokensComPersonalizacao(tema, ap.cores);
  const ft = FONTES[ap.fonteTitulo === "tema" ? tema.fonteTitulo : ap.fonteTitulo];
  const fx = FONTES[ap.fonteTexto === "tema" ? tema.fonteTexto : ap.fonteTexto];
  const css = `:root{${cssDosTokens(tokens)}--fonte-titulo:${ft};--fonte-texto:${fx};color-scheme:${tema.modo === "escuro" ? "dark" : "light"}}`;
  return (
    <html lang="pt-BR" data-tema={tema.id} data-modo={tema.modo} className={`${playfair.variable} ${cormorant.variable} ${inter.variable} ${manrope.variable} h-full antialiased`}>
      <head>
        <style dangerouslySetInnerHTML={{ __html: css }} />
      </head>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
