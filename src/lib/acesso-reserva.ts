import "server-only";
import { cookies } from "next/headers";
import { banco } from "./db";
import { enderecoSiteObrigatorio } from "./env";
import { segredoPersistente } from "./motor/bd";

// Acesso do hóspede à própria reserva SEM conta: link assinado (HMAC do código com segredo
// exclusivo do projeto) ou consulta por código + e-mail, que grava um cookie httpOnly por reserva.
// Códigos são aleatórios (~49 bits) e a consulta tem limite de tentativas: inviável enumerar.

async function segredo() {
  return segredoPersistente(await banco(), "reservas");
}

export async function tokenReserva(codigo: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(await segredo()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`reserva:${codigo.toUpperCase()}`));
  return Buffer.from(sig).toString("base64url").slice(0, 32);
}

export async function linkReserva(codigo: string, caminho = "") {
  return `${await enderecoSiteObrigatorio()}/reserva/${codigo}${caminho}?t=${await tokenReserva(codigo)}`;
}

const nomeCookie = (codigo: string) => `pepe_r_${codigo.toUpperCase()}`;

export async function concederAcesso(codigo: string) {
  (await cookies()).set(nomeCookie(codigo), await tokenReserva(codigo), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
}

// Valida o token da URL ou o cookie. (Gravar cookie só é permitido em Server Actions/Route Handlers.)
export async function temAcesso(codigo: string, tokenUrl?: string | null) {
  const esperado = await tokenReserva(codigo);
  if (tokenUrl && tokenUrl === esperado) return true;
  return (await cookies()).get(nomeCookie(codigo))?.value === esperado;
}
