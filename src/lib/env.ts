import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

// Variáveis e segredos do ambiente (Cloudflare vars/secrets; em dev, .dev.vars).
export type Ambiente = "desenvolvimento" | "homologacao" | "producao";

export type Env = {
  AMBIENTE?: string;
  FUSO_COMERCIAL?: string;
  ENDERECO_SITE?: string;
  ADMIN_SENHA?: string;
  PAGAMENTO_PROVEDOR?: string;
  PAYMENT_MODE?: string; // "teste" | "producao" (confere com o tipo de credencial)
  MERCADOPAGO_ACCESS_TOKEN?: string;
  MERCADOPAGO_WEBHOOK_SECRET?: string;
  MERCADOPAGO_API_URL?: string;
  MERCADOPAGO_CONTA_ID?: string;
  RESEND_API_KEY?: string;
  EMAIL_REMETENTE?: string;
  RESEND_API_URL?: string;
};

export async function lerEnv(): Promise<Env> {
  const { env } = await getCloudflareContext({ async: true });
  return { ...(process.env as Env), ...(env as unknown as Env) };
}

export async function ambiente(): Promise<Ambiente> {
  const a = (await lerEnv()).AMBIENTE;
  return a === "producao" || a === "homologacao" ? a : "desenvolvimento";
}

// Endereço canônico do site: SEMPRE da configuração (nunca de cabeçalhos da requisição em produção).
export async function enderecoSite(): Promise<string> {
  const e = await lerEnv();
  const v = e.ENDERECO_SITE?.trim().replace(/\/+$/, "");
  if (v) return v;
  // Sem endereço configurado não se presume domínio algum (nenhum domínio foi registrado ainda).
  return "http://localhost:3000";
}

// Para cobranças, links seguros e e-mails: em produção, ENDERECO_SITE é obrigatório (falha fechada).
export async function enderecoSiteObrigatorio(): Promise<string> {
  const e = await lerEnv();
  const v = e.ENDERECO_SITE?.trim().replace(/\/+$/, "");
  if (!v && (await ambiente()) === "producao") throw new Error("ENDERECO_SITE não configurado: links e cobranças bloqueados até definir o endereço oficial.");
  return v || "http://localhost:3000";
}
