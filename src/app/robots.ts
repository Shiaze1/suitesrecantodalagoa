import type { MetadataRoute } from "next";
import { obterConfigSite } from "@/lib/db";
import { enderecoSite } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const [site, base] = await Promise.all([obterConfigSite(), enderecoSite()]);
  if (!site.publicado) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/reserva", "/pagamento", "/disponibilidade"] }, sitemap: `${base}/sitemap.xml` };
}
