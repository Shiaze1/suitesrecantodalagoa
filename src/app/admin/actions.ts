"use server";

import { redirect } from "next/navigation";
import { auditar } from "@/lib/auditoria";
import { autenticar, bloqueado, conferirSenha, dentroDoLimite, encerrarSessao, exigirPermissao, hashSenha, iniciarSessao, ipDaRequisicao, impressao, limparLimite, revogarSessoes, SemSenhaConfigurada, senhaForte, usuarioDaSessao } from "@/lib/auth";
import { banco } from "@/lib/db";
import { executar, uma } from "@/lib/motor/bd";
import { papeis, PERMISSOES, type Papel } from "@/lib/permissoes";
import { alterar, atorDe, recusar, txt, type Estado } from "./base";

export async function entrar(_: Estado, fd: FormData): Promise<Estado> {
  const ip = await impressao(await ipDaRequisicao());
  const chave = `login:${ip}`;
  if (await bloqueado(chave, 8)) return { erro: "Muitas tentativas. Aguarde 15 minutos." };
  const login = txt(fd, "usuario", 60);
  let u;
  try {
    u = await autenticar(login, String(fd.get("senha") ?? ""));
  } catch (e) {
    if (e instanceof SemSenhaConfigurada) return { erro: "O painel ainda não tem senha. Configure o segredo ADMIN_SENHA (veja GUIA-DEPLOY.md)." };
    throw e;
  }
  if (!u) {
    await dentroDoLimite(chave, 8, 15 * 60_000);
    await auditar({ tipo: "usuario", nome: login }, "painel.login_recusado", `usuario ${login}`);
    return { erro: "Usuário ou senha incorretos." };
  }
  await limparLimite(chave);
  await iniciarSessao(u.id, u.versao, u.salt);
  await auditar({ tipo: "usuario", id: u.id, nome: login }, "painel.entrar", `usuario ${login}`);
  redirect("/admin");
}

export async function sair() {
  await encerrarSessao();
  redirect("/admin/login");
}

export async function alterarSenha(_: Estado, fd: FormData): Promise<Estado> {
  const u = await exigirPermissao("painel");
  const db = await banco();
  const atual = String(fd.get("atual") ?? "");
  const nova = String(fd.get("nova") ?? "");
  const cred = await uma<{ senha_salt: string; senha_hash: string }>(db, "SELECT senha_salt, senha_hash FROM usuarios WHERE id = ?", u.id);
  if (!cred || !(await conferirSenha(atual, cred.senha_salt, cred.senha_hash))) return { erro: "A senha atual está incorreta." };
  if (!senhaForte(nova)) return { erro: "A nova senha precisa de ao menos 10 caracteres, com letras e números." };
  if (nova !== fd.get("confirmacao")) return { erro: "A confirmação não confere." };
  const { salt, hash } = await hashSenha(nova);
  await executar(db, "UPDATE usuarios SET senha_salt = ?, senha_hash = ?, versao_sessao = versao_sessao + 1 WHERE id = ?", salt, hash, u.id);
  const v = await uma<{ versao_sessao: number }>(db, "SELECT versao_sessao FROM usuarios WHERE id = ?", u.id);
  await iniciarSessao(u.id, v!.versao_sessao, salt);
  await auditar(atorDe(u), "usuario.trocar_senha", `usuario ${u.login}`);
  return { ok: "Senha alterada. Outros aparelhos foram desconectados." };
}

export async function sairDeTodos(): Promise<void> {
  const u = await usuarioDaSessao();
  if (!u) redirect("/admin/login");
  await revogarSessoes(u.id);
  await auditar(atorDe(u), "usuario.sair_todos", `usuario ${u.login}`);
  redirect("/admin/login");
}

export async function salvarUsuario(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("usuarios", "usuario.salvar", async (ctx) => {
    const db = await banco();
    const id = Number(fd.get("id") || 0);
    const nome = txt(fd, "nome", 80);
    const login = txt(fd, "login", 40).toLowerCase();
    const email = txt(fd, "email", 120) || null;
    const papel = txt(fd, "papel") as Papel;
    const extras = fd.getAll("extras").map(String).filter((p) => p in PERMISSOES);
    const ativo = fd.get("ativo") === "on" ? 1 : 0;
    const senha = String(fd.get("senha") ?? "");
    if (!nome || !/^[a-z0-9._-]{3,40}$/.test(login)) recusar("Informe nome e login (3+ letras minúsculas, números, ponto, hífen).");
    if (!(papel in papeis)) recusar("Papel inválido.");
    if (id === ctx.usuario.id && (papel !== ctx.usuario.papel || !ativo)) recusar("Você não pode alterar o próprio papel nem se desativar.");
    if (id) {
      const antes = await uma(db, "SELECT nome, login, email, papel, permissoes_extras, ativo FROM usuarios WHERE id = ?", id);
      if (!antes) recusar("Usuário não encontrado.");
      if (antes!.papel === "proprietario" && (papel !== "proprietario" || !ativo)) {
        const outros = await uma<{ n: number }>(db, "SELECT COUNT(*) AS n FROM usuarios WHERE papel = 'proprietario' AND ativo = 1 AND id <> ?", id);
        if (!outros?.n) recusar("É preciso manter ao menos um proprietário ativo.");
      }
      await executar(db, "UPDATE usuarios SET nome = ?, login = ?, email = ?, papel = ?, permissoes_extras = ?, ativo = ? WHERE id = ?", nome, login, email, papel, JSON.stringify(extras), ativo, id);
      if (senha) {
        if (!senhaForte(senha)) recusar("Senha fraca: mínimo de 10 caracteres com letras e números.");
        const { salt, hash } = await hashSenha(senha);
        await executar(db, "UPDATE usuarios SET senha_salt = ?, senha_hash = ? WHERE id = ?", salt, hash, id);
      }
      if (senha || !ativo || antes!.papel !== papel) await revogarSessoes(id);
      ctx.antes = antes;
    } else {
      if (!senhaForte(senha)) recusar("Defina uma senha inicial com 10+ caracteres, letras e números.");
      const { salt, hash } = await hashSenha(senha);
      await executar(db, "INSERT INTO usuarios (nome, login, email, papel, permissoes_extras, senha_salt, senha_hash, ativo, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", nome, login, email, papel, JSON.stringify(extras), salt, hash, ativo, new Date().toISOString());
    }
    ctx.alvo = `usuario ${login}`;
    ctx.depois = { nome, login, email, papel, extras, ativo };
    return id ? "Usuário atualizado." : "Usuário criado.";
  });
}
