import "server-only";
import { refresh } from "next/cache";
import { z } from "zod";
import { auditar, type Ator } from "@/lib/auditoria";
import { permissaoOuErro, type Usuario } from "@/lib/auth";
import type { Permissao } from "@/lib/permissoes";

export type Estado = { ok?: string; erro?: string; confirmar?: string };

export class Recusa extends Error {}
export class PedeConfirmacao extends Error {}
export const recusar = (msg: string): never => {
  throw new Recusa(msg);
};

export type Contexto = { usuario: Usuario; alvo?: string; antes?: unknown; depois?: unknown; motivo?: string };
export const atorDe = (u: Usuario): Ator => ({ tipo: "usuario", id: u.id, nome: `${u.nome} (${u.login})` });
export const nomeDe = (u: Usuario) => `${u.nome} (${u.login})`;

// Executa uma alteração do painel: confere sessão e permissão NO SERVIDOR, trata erros,
// grava auditoria (antes/depois/motivo) e atualiza a tela.
export async function alterar(permissao: Permissao, acao: string, fn: (ctx: Contexto) => Promise<string | void>): Promise<Estado> {
  const u = await permissaoOuErro(permissao);
  if ("erro" in u) return { erro: u.erro };
  const ctx: Contexto = { usuario: u };
  try {
    const ok = (await fn(ctx)) ?? "Alterações salvas.";
    await auditar(atorDe(u), acao, ctx.alvo, ctx.antes, ctx.depois, ctx.motivo);
    refresh();
    return { ok };
  } catch (e) {
    if (e instanceof Recusa) return { erro: e.message };
    if (e instanceof PedeConfirmacao) return { confirmar: e.message };
    if (e instanceof z.ZodError) return { erro: e.issues[0]?.message ?? "Dados inválidos." };
    if (e instanceof Error && /UNIQUE constraint/.test(e.message)) return { erro: "Já existe um cadastro igual a este." };
    if (e instanceof Error && /NEXT_REDIRECT/.test(e.message)) throw e;
    console.error("[painel]", acao, e);
    return { erro: "Não foi possível concluir. Tente novamente." };
  }
}

// Leitura de campos de formulário.
export const txt = (fd: FormData, k: string, max = 500) => String(fd.get(k) ?? "").trim().slice(0, max);
export const num = (fd: FormData, k: string) => {
  const v = String(fd.get(k) ?? "").trim();
  return v === "" ? null : Number(v.replace(",", "."));
};
export const int = (fd: FormData, k: string, padrao = 0) => {
  const n = num(fd, k);
  return n == null || !Number.isFinite(n) ? padrao : Math.trunc(n);
};
export const marcado = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "1";
