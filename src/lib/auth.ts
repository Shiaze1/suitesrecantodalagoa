import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { banco } from "./db";
import { ambiente, lerEnv } from "./env";
import { executar, gravarConfigBruta, lerConfigBruta, uma } from "./motor/bd";
import { permissoesDe, pode, type Papel, type Permissao } from "./permissoes";

// Autenticação do painel (reaproveitada do projeto base e reforçada):
// PBKDF2-SHA256, cookie httpOnly assinado com HMAC, versão de sessão por usuário
// (trocar senha ou "encerrar sessões" invalida todos os cookies), limite de tentativas no D1.

const COOKIE = "pepe_painel";
const DURACAO_S = 60 * 60 * 12;
const ITERACOES = 100_000; // máximo de PBKDF2 aceito pelos Workers

const enc = new TextEncoder();
const hex = (b: ArrayBuffer | Uint8Array) => [...(b instanceof Uint8Array ? b : new Uint8Array(b))].map((x) => x.toString(16).padStart(2, "0")).join("");
const aleatorio = (n: number) => hex(crypto.getRandomValues(new Uint8Array(n)));

async function gerarHash(senha: string, salt: string) {
  const chave = await crypto.subtle.importKey("raw", enc.encode(senha), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: ITERACOES }, chave, 256);
  return hex(bits);
}

// Comparação em tempo constante via HMAC com chave aleatória.
export async function iguais(a: string, b: string) {
  const k = await crypto.subtle.importKey("raw", crypto.getRandomValues(new Uint8Array(32)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const [x, y] = await Promise.all([crypto.subtle.sign("HMAC", k, enc.encode(a)), crypto.subtle.sign("HMAC", k, enc.encode(b))]);
  return hex(x) === hex(y);
}

export class SemSenhaConfigurada extends Error {}

export type Usuario = { id: number; nome: string; login: string; email: string | null; papel: Papel; permissoes: Permissao[]; ultimoAcesso: string | null };

async function segredoSessao(): Promise<string> {
  const db = await banco();
  const atual = await lerConfigBruta<{ segredo?: string }>(db, "auth");
  if (atual?.segredo) return atual.segredo;
  const segredo = aleatorio(32);
  await gravarConfigBruta(db, "auth", { ...(atual ?? {}), segredo });
  return segredo;
}

async function chaveSessao() {
  return crypto.subtle.importKey("raw", enc.encode(await segredoSessao()), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

// Impressão digital anônima (ex.: IP) — nunca guarda o valor original.
export async function impressao(valor: string) {
  return hex(await crypto.subtle.sign("HMAC", await chaveSessao(), enc.encode(`impressao:${valor}`))).slice(0, 32);
}

export async function hashSenha(senha: string) {
  const salt = aleatorio(16);
  return { salt, hash: await gerarHash(senha, salt) };
}

export async function conferirSenha(senha: string, salt: string, hash: string) {
  return iguais(await gerarHash(senha, salt), hash);
}

export function senhaForte(s: string) {
  return s.length >= 10 && /[a-zA-Z]/.test(s) && /\d/.test(s);
}

// Primeiro acesso: cria o usuário "proprietario" com a senha do segredo ADMIN_SENHA (somente deste projeto).
export async function garantirUsuarioInicial() {
  const db = await banco();
  const n = await uma<{ n: number }>(db, "SELECT COUNT(*) AS n FROM usuarios");
  if (n && n.n > 0) return;
  const inicial = (await lerEnv()).ADMIN_SENHA;
  if (!inicial) throw new SemSenhaConfigurada();
  const { salt, hash } = await hashSenha(inicial);
  await executar(db, `INSERT OR IGNORE INTO usuarios (nome, login, papel, senha_salt, senha_hash, ativo, criado_em) VALUES ('Proprietário', 'proprietario', 'proprietario', ?, ?, 1, ?)`, salt, hash, new Date().toISOString());
}

export async function autenticar(login: string, senha: string) {
  await garantirUsuarioInicial();
  const db = await banco();
  const u = await uma<{ id: number; senha_salt: string; senha_hash: string; versao_sessao: number }>(db, "SELECT id, senha_salt, senha_hash, versao_sessao FROM usuarios WHERE login = ? AND ativo = 1", login.trim());
  const ok = await conferirSenha(senha, u?.senha_salt ?? "x", u?.senha_hash ?? "x");
  if (!u || !ok) return undefined;
  await executar(db, "UPDATE usuarios SET ultimo_acesso = ? WHERE id = ?", new Date().toISOString(), u.id);
  return { id: u.id, versao: u.versao_sessao, salt: u.senha_salt };
}

async function assinatura(id: number, versao: number, sal: string, expira: string) {
  return Buffer.from(await crypto.subtle.sign("HMAC", await chaveSessao(), enc.encode(`painel:${id}:${versao}:${sal}:${expira}`))).toString("base64url");
}

export async function iniciarSessao(id: number, versao: number, sal: string) {
  const expira = String(Math.floor(Date.now() / 1000) + DURACAO_S);
  (await cookies()).set(COOKIE, `${id}.${expira}.${await assinatura(id, versao, sal, expira)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: (await ambiente()) !== "desenvolvimento",
    path: "/",
    maxAge: DURACAO_S,
  });
}

export async function encerrarSessao() {
  (await cookies()).delete(COOKIE);
}

// Revoga todas as sessões de um usuário (troca de senha, desligamento, "sair de todos os dispositivos").
export async function revogarSessoes(id: number) {
  await executar(await banco(), "UPDATE usuarios SET versao_sessao = versao_sessao + 1 WHERE id = ?", id);
}

export const usuarioDaSessao = cache(async (): Promise<Usuario | undefined> => {
  const [id, expira, ass] = (await cookies()).get(COOKIE)?.value.split(".") ?? [];
  if (!id || !expira || !ass || Number(expira) * 1000 < Date.now()) return undefined;
  const r = await uma<Record<string, unknown>>(await banco(), "SELECT * FROM usuarios WHERE id = ? AND ativo = 1", Number(id));
  if (!r) return undefined;
  try {
    if (!(await iguais(await assinatura(Number(id), Number(r.versao_sessao), String(r.senha_salt), expira), ass))) return undefined;
  } catch {
    return undefined;
  }
  const papel = r.papel as Papel;
  return {
    id: Number(r.id), nome: String(r.nome), login: String(r.login), email: (r.email as string) ?? null, papel,
    permissoes: permissoesDe(papel, JSON.parse(String(r.permissoes_extras ?? "[]"))), ultimoAcesso: (r.ultimo_acesso as string) ?? null,
  };
});

// Chamar no início de TODA página e Server Action do painel.
export async function exigirPermissao(p: Permissao = "painel"): Promise<Usuario> {
  const u = await usuarioDaSessao();
  if (!u) redirect("/admin/login");
  if (!pode(u.permissoes, p)) redirect(`/admin?negado=${encodeURIComponent(p)}`);
  return u;
}

// Variante para Server Actions que devolvem erro em vez de redirecionar.
export async function permissaoOuErro(p: Permissao): Promise<Usuario | { erro: string }> {
  const u = await usuarioDaSessao();
  if (!u) return { erro: "Sessão expirada. Entre novamente." };
  if (!pode(u.permissoes, p)) return { erro: "Você não tem permissão para esta operação." };
  return u;
}

// ---------------------------------------------------------------- Limite de tentativas (genérico)

export async function ipDaRequisicao() {
  const h = await headers();
  return h.get("cf-connecting-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}

// Conta uma tentativa na chave; devolve true se ainda está dentro do limite.
export async function dentroDoLimite(chave: string, max: number, janelaMs: number) {
  const agora = Date.now();
  const db = await banco();
  await executar(
    db,
    `INSERT INTO limites (chave, n, ate) VALUES (?, 1, ?)
     ON CONFLICT(chave) DO UPDATE SET n = CASE WHEN ate < ? THEN 1 ELSE n + 1 END, ate = CASE WHEN ate < ? THEN excluded.ate ELSE ate END`,
    chave, agora + janelaMs, agora, agora,
  );
  const r = await uma<{ n: number }>(db, "SELECT n FROM limites WHERE chave = ?", chave);
  return (r?.n ?? 0) <= max;
}

export async function bloqueado(chave: string, max: number) {
  const r = await uma<{ n: number; ate: number }>(await banco(), "SELECT n, ate FROM limites WHERE chave = ?", chave);
  return !!r && r.n >= max && r.ate > Date.now();
}

export async function limparLimite(chave: string) {
  await executar(await banco(), "DELETE FROM limites WHERE chave = ?", chave);
}
