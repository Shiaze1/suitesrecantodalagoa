import { salvarUsuario } from "@/app/admin/actions";
import { FormAdmin } from "@/components/admin/form-admin";
import { Bloco, Cabecalho, Campo, Etiqueta, Expansivel, Interruptor } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco, todas } from "@/lib/db";
import { formatarDataHora } from "@/lib/format";
import { papeis, PERMISSOES, type Papel } from "@/lib/permissoes";

export const metadata = { title: "Usuários" };
type U = { id: number; nome: string; login: string; email: string | null; papel: Papel; permissoes_extras: string; ativo: number; ultimo_acesso: string | null };

function Campos({ u }: { u?: U }) {
  const extras: string[] = u ? JSON.parse(u.permissoes_extras || "[]") : [];
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {u && <input type="hidden" name="id" value={u.id} />}
      <Campo rotulo="Nome"><input name="nome" defaultValue={u?.nome} className="campo" /></Campo>
      <Campo rotulo="Login"><input name="login" defaultValue={u?.login} autoComplete="off" className="campo" /></Campo>
      <Campo rotulo="E-mail"><input type="email" name="email" defaultValue={u?.email ?? ""} className="campo" /></Campo>
      <Campo rotulo="Papel"><select name="papel" defaultValue={u?.papel ?? "recepcao"} className="campo">{(Object.entries(papeis) as [Papel, { nome: string }][]).map(([k, p]) => <option key={k} value={k}>{p.nome}</option>)}</select></Campo>
      <Campo rotulo={u ? "Nova senha (opcional)" : "Senha inicial"} dica="10+ caracteres com letras e números."><input type="password" name="senha" autoComplete="new-password" className="campo" /></Campo>
      <div className="flex items-end"><Interruptor nome="ativo" rotulo="Ativo" marcado={u ? !!u.ativo : true} /></div>
      <fieldset className="sm:col-span-3"><legend className="rotulo">Permissões extras (além do papel)</legend>
        <div className="grid gap-1 sm:grid-cols-2">{Object.entries(PERMISSOES).map(([k, v]) => <label key={k} className="flex gap-2 text-sm"><input type="checkbox" name="extras" value={k} defaultChecked={extras.includes(k)} /> {v}</label>)}</div>
      </fieldset>
    </div>
  );
}

export default async function Usuarios() {
  await exigirPermissao("usuarios");
  const lista = await todas<U>(await banco(), "SELECT id, nome, login, email, papel, permissoes_extras, ativo, ultimo_acesso FROM usuarios ORDER BY ativo DESC, nome");
  return (
    <div className="max-w-5xl space-y-5">
      <Cabecalho titulo="Usuários e permissões" descricao="Cada pessoa com seu próprio acesso. Trocar senha, papel ou desativar encerra as sessões abertas do usuário." />
      <Bloco titulo="Papéis">
        <ul className="grid gap-2 text-sm sm:grid-cols-2">{Object.values(papeis).map((p) => <li key={p.nome}><b>{p.nome}</b> — {p.descricao}</li>)}</ul>
      </Bloco>
      <Bloco titulo="Equipe" acoes={<Expansivel resumo="+ Novo usuário"><FormAdmin acao={salvarUsuario} botao="Criar usuário"><Campos /></FormAdmin></Expansivel>}>
        <ul className="divide-y divide-borda">{lista.map((u) => (
          <li key={u.id} className="py-3">
            <Expansivel resumo={<span className="flex flex-wrap items-center gap-2"><b>{u.nome}</b> <span className="text-suave">@{u.login}</span> <Etiqueta cor="azul">{papeis[u.papel]?.nome}</Etiqueta>{!u.ativo && <Etiqueta cor="vermelho">inativo</Etiqueta>}<span className="text-xs text-suave">{u.ultimo_acesso ? `último acesso ${formatarDataHora(u.ultimo_acesso)}` : "nunca acessou"}</span></span>}>
              <FormAdmin acao={salvarUsuario}><Campos u={u} /></FormAdmin>
            </Expansivel>
          </li>
        ))}</ul>
      </Bloco>
    </div>
  );
}
