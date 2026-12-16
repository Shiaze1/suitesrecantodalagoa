import { salvarCategoria, salvarComodidade } from "@/app/admin/acoes-catalogo";
import { FormAdmin } from "@/components/admin/form-admin";
import { Bloco, Cabecalho, Campo, Expansivel, Interruptor } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { listarComodidades } from "@/lib/dados-site";
import { banco } from "@/lib/db";
import { listarCategorias } from "@/lib/motor/catalogo";
import { ICONES_COMODIDADE } from "@/components/icones";

export const metadata = { title: "Categorias e comodidades" };

export default async function Categorias() {
  await exigirPermissao("acomodacoes");
  const [cats, comods] = await Promise.all([listarCategorias(await banco(), true), listarComodidades(false)]);
  const icones = Object.keys(ICONES_COMODIDADE);
  return (
    <div className="space-y-5">
      <Cabecalho titulo="Categorias e comodidades" descricao="As comodidades vêm todas DESATIVADAS: ative apenas as que realmente existem." />
      <Bloco titulo="Categorias de suítes" acoes={<Expansivel resumo="+ Nova categoria"><FormAdmin acao={salvarCategoria} botao="Criar" className="grid gap-3 sm:grid-cols-3"><Campo rotulo="Nome"><input name="nome" className="campo" /></Campo><Campo rotulo="Descrição curta" className="sm:col-span-2"><input name="descricao_curta" className="campo" /></Campo></FormAdmin></Expansivel>}>
        <ul className="divide-y divide-borda">
          {cats.map((c) => (
            <li key={c.id} className="py-3">
              <FormAdmin acao={salvarCategoria} className="grid gap-3 sm:grid-cols-5 sm:items-end">
                <input type="hidden" name="id" value={c.id} />
                <Campo rotulo="Nome"><input name="nome" defaultValue={c.nome} className="campo" /></Campo>
                <Campo rotulo="Descrição curta" className="sm:col-span-2"><input name="descricao_curta" defaultValue={c.descricaoCurta} className="campo" /></Campo>
                <Campo rotulo="Ordem"><input type="number" name="ordem" defaultValue={c.ordem} className="campo" /></Campo>
                <Interruptor nome="ativo" rotulo="Ativa" marcado={c.ativo} />
              </FormAdmin>
            </li>
          ))}
          {!cats.length && <li className="py-3 text-sm text-suave">Nenhuma categoria.</li>}
        </ul>
      </Bloco>
      <Bloco titulo="Comodidades" acoes={<Expansivel resumo="+ Nova comodidade"><FormAdmin acao={salvarComodidade} botao="Criar" className="grid gap-3 sm:grid-cols-3"><Campo rotulo="Nome"><input name="nome" className="campo" /></Campo><Campo rotulo="Ícone"><select name="icone" className="campo">{icones.map((i) => <option key={i}>{i}</option>)}</select></Campo><Campo rotulo="Grupo"><select name="grupo" className="campo"><option value="suite">Suíte</option><option value="propriedade">Propriedade</option></select></Campo></FormAdmin></Expansivel>}>
        <ul className="divide-y divide-borda">
          {comods.map((c) => (
            <li key={c.id} className="py-2">
              <FormAdmin acao={salvarComodidade} className="grid gap-3 sm:grid-cols-6 sm:items-end">
                <input type="hidden" name="id" value={c.id} />
                <Campo rotulo="Nome" className="sm:col-span-2"><input name="nome" defaultValue={c.nome} className="campo" /></Campo>
                <Campo rotulo="Ícone"><select name="icone" defaultValue={c.icone} className="campo">{[...new Set([c.icone, ...icones])].map((i) => <option key={i}>{i}</option>)}</select></Campo>
                <Campo rotulo="Grupo"><select name="grupo" defaultValue={c.grupo} className="campo"><option value="suite">Suíte</option><option value="propriedade">Propriedade</option></select></Campo>
                <Interruptor nome="ativo" rotulo="Existe/ativa" marcado={c.ativo} />
                <Interruptor nome="destaque" rotulo="Mostrar na home" marcado={c.destaqueHome} />
              </FormAdmin>
            </li>
          ))}
        </ul>
      </Bloco>
    </div>
  );
}
