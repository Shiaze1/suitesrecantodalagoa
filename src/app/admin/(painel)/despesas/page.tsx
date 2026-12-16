import { cancelarDespesa, salvarDespesa } from "@/app/admin/acoes-operacao";
import { FormAdmin } from "@/components/admin/form-admin";
import { Bloco, Cabecalho, Campo, Vazio } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco, obterConfigReservas, todas } from "@/lib/db";
import { hojeNoFuso } from "@/lib/hospedagem/datas";
import { formatarPreco } from "@/lib/format";
import { listarSuites } from "@/lib/motor/catalogo";

export const metadata = { title: "Despesas" };
const CATS = { limpeza: "Limpeza", manutencao: "Manutenção", energia: "Energia", agua: "Água", internet: "Internet", produtos: "Produtos", servicos: "Serviços", marketing: "Marketing", comissoes: "Comissões", outros: "Outros" };

export default async function Despesas() {
  await exigirPermissao("financeiro.registrar");
  const db = await banco();
  const hoje = hojeNoFuso((await obterConfigReservas()).fuso);
  const [suites, lista] = await Promise.all([listarSuites(db), todas<{ id: number; data: string; categoria: keyof typeof CATS; descricao: string; valor: number; forma: string; cancelada_em: string | null }>(db, "SELECT * FROM despesas ORDER BY data DESC, id DESC LIMIT 200")]);
  return (
    <div className="space-y-5">
      <Cabecalho titulo="Despesas" descricao="Controle gerencial de custos (não substitui contabilidade nem emissão fiscal)." />
      <Bloco titulo="Registrar despesa">
        <FormAdmin acao={salvarDespesa} botao="Registrar" className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Campo rotulo="Data"><input type="date" name="data" defaultValue={hoje} className="campo" /></Campo>
          <Campo rotulo="Categoria"><select name="categoria" className="campo">{Object.entries(CATS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Campo>
          <Campo rotulo="Descrição" className="lg:col-span-2"><input name="descricao" className="campo" /></Campo>
          <Campo rotulo="Valor (R$)"><input name="valor" className="campo" inputMode="decimal" /></Campo>
          <Campo rotulo="Suíte (opcional)"><select name="suite_id" className="campo"><option value="">—</option>{suites.map((s) => <option key={s.id} value={s.id}>{s.numero}</option>)}</select></Campo>
        </FormAdmin>
      </Bloco>
      <Bloco titulo="Lançamentos">
        {lista.length ? (
          <table className="tabela w-full text-sm"><thead><tr><th>Data</th><th>Categoria</th><th>Descrição</th><th className="text-right">Valor</th><th /></tr></thead>
            <tbody>{lista.map((d) => (
              <tr key={d.id} className={`border-t border-borda ${d.cancelada_em ? "line-through opacity-50" : ""}`}>
                <td className="px-3 py-2">{d.data}</td><td className="px-3 py-2">{CATS[d.categoria]}</td><td className="px-3 py-2">{d.descricao}</td><td className="px-3 py-2 text-right">{formatarPreco(d.valor)}</td>
                <td className="px-3 py-2">{!d.cancelada_em && <FormAdmin acao={cancelarDespesa} botao="Cancelar" perigo><input type="hidden" name="id" value={d.id} /></FormAdmin>}</td>
              </tr>
            ))}</tbody></table>
        ) : <Vazio>Nenhuma despesa registrada.</Vazio>}
      </Bloco>
    </div>
  );
}
