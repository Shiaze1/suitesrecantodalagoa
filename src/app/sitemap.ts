import type { MetadataRoute } from "next";
import { politicasPublicadas, suitesPublicas } from "@/lib/dados-site";
import { obterConfigSite } from "@/lib/db";
import { enderecoSite } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [site, base] = await Promise.all([obterConfigSite(), enderecoSite()]);
  if (!site.publicado) return [];
  const [suites, politicas] = await Promise.all([suitesPublicas(), politicasPublicadas()]);
  return [
    ...["", "/suites", "/sobre", "/galeria", "/localizacao", "/contato", "/ajuda"].map((c) => ({ url: `${base}${c}`, changeFrequency: "weekly" as const })),
    ...suites.map((s) => ({ url: `${base}/suites/${s.slug}`, changeFrequency: "weekly" as const })),
    ...politicas.map((p) => ({ url: `${base}/politicas/${p.slug}`, changeFrequency: "monthly" as const })),
  ];
}
