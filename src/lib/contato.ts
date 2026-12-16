import type { ConfigSite } from "./hospedagem/config.ts";

// Link do WhatsApp só quando o número foi cadastrado pelo proprietário (nunca um número inventado).
export function linkWhatsApp(site: Pick<ConfigSite, "whatsapp" | "mensagemWhatsApp">, mensagem?: string) {
  const n = site.whatsapp.replace(/\D/g, "");
  if (n.length < 10) return null;
  const numero = n.length <= 11 ? `55${n}` : n;
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem ?? site.mensagemWhatsApp)}`;
}

export function enderecoCompleto(site: Pick<ConfigSite, "endereco" | "cidade" | "uf" | "cep">) {
  return [site.endereco, [site.cidade, site.uf].filter(Boolean).join("/"), site.cep].filter(Boolean).join(" · ");
}
