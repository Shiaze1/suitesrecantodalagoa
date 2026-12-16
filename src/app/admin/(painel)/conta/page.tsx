import { alterarSenha, sairDeTodos } from "@/app/admin/actions";
import { FormAdmin } from "@/components/admin/form-admin";
import { Bloco, Cabecalho, Campo } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { papeis, PERMISSOES } from "@/lib/permissoes";

export const metadata = { title: "Minha conta" };

export default async function Conta() {
  const u = await exigirPermissao("painel");
  return (
    <div className="max-w-3xl space-y-5">
      <Cabecalho titulo="Minha conta" descricao={`${u.nome} · @${u.login} · ${papeis[u.papel].nome}`} />
      <Bloco titulo="Alterar senha">
        <FormAdmin acao={alterarSenha} botao="Alterar senha" className="grid gap-3 sm:grid-cols-3">
          <Campo rotulo="Senha atual"><input type="password" name="atual" autoComplete="current-password" className="campo" /></Campo>
          <Campo rotulo="Nova senha" dica="10+ caracteres com letras e números."><input type="password" name="nova" autoComplete="new-password" className="campo" /></Campo>
          <Campo rotulo="Confirmar"><input type="password" name="confirmacao" autoComplete="new-password" className="campo" /></Campo>
        </FormAdmin>
      </Bloco>
      <Bloco titulo="Sessões">
        <p className="mb-3 text-sm text-suave">Encerra o acesso em todos os dispositivos (inclusive este).</p>
        <form action={sairDeTodos}><button className="botao-perigo">Sair de todos os dispositivos</button></form>
      </Bloco>
      <Bloco titulo="Minhas permissões"><ul className="list-disc pl-5 text-sm">{u.permissoes.map((p) => <li key={p}>{PERMISSOES[p]}</li>)}</ul></Bloco>
    </div>
  );
}
