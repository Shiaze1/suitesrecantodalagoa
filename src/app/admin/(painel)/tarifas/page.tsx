import { removerRestricao, salvarRegraDesconto, salvarRestricao, salvarTemporada, tarifaManual } from "@/app/admin/acoes-catalogo";
import { FormAdmin } from "@/components/admin/form-admin";
import { Bloco, Cabecalho, Campo, Etiqueta, Expansivel, Interruptor, Vazio } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco, todas } from "@/lib/db";
import { formatarPreco, reaisParaCampo } from "@/lib/format";
import { formatarDataCurta, hojeNoFuso, somarDias } from "@/lib/hospedagem/datas";
import { listarCategorias, listarSuites } from "@/lib/motor/catalogo";

export const metadata = { title: "Tarifas e temporadas" };

type Temporada = { id: number; nome: string; tipo: string; inicio: string; fim: string; prioridade: number; modo: string; valor: number; categoria_id: number | null; suite_id: number | null; noites_min: number | null; noites_max: number | null; descricao: string; publica: number; ativo: number };
type Restricao = { id: number; data: string; suite_id: number | null; fechado_venda: number; fechado_chegada: number; fechado_saida: number; noites_min: number | null; motivo: string };
type Regra = { id: number; nome: string; tipo: string; parametro: number; percentual_bps: number; acumulavel: number; ativo: number };
type Manual = { suite_id: number; noite: string; preco: number; motivo: string };

const TIPOS = ["alta", "baixa", "feriado", "evento", "pacote", "especial"];
const REGRAS: Record<string, string> = { estadia_longa: "Estadia longa (noites mín.)", antecedencia: "Antecedência (dias mín.)", ultima_hora: "Última hora (dias máx.)" };
const valorTemp = (t: Temporada) => (t.modo === "fixo" ? `${formatarPreco(t.valor)}/noite` : `${t.valor > 0 ? "+" : ""}${(t.valor / 100).toLocaleString("pt-BR")}%`);

export default async function Tarifas() {
  await exigirPermissao("tarifas");
  const db = await banco();
  const hoje = hojeNoFuso();
  const [suites, categorias, temporadas, restricoes, regras, manuais] = await Promise.all([
    listarSuites(db),
    listarCategorias(db),
    todas<Temporada>(db, "SELECT * FROM temporadas WHERE fim > ? ORDER BY inicio", hoje),
    todas<Restricao>(db, "SELECT * FROM restricoes_datas WHERE data >= ? ORDER BY data LIMIT 200", hoje),
    todas<Regra>(db, "SELECT * FROM regras_desconto ORDER BY tipo, parametro"),
    todas<Manual>(db, "SELECT suite_id, noite, preco, motivo FROM tarifas_diarias WHERE noite >= ? ORDER BY noite, suite_id LIMIT 300", hoje),
  ]);
  const nomeSuite = new Map(suites.map((s) => [s.id, `${s.numero} ${s.nome}`]));
  const camposTemporada = (t?: Temporada) => (
    <>
      {t && <input type="hidden" name="id" value={t.id} />}
      <div className="grid gap-3 sm:grid-cols-4">
        <Campo rotulo="Nome"><input name="nome" defaultValue={t?.nome} className="campo" /></Campo>
        <Campo rotulo="Tipo"><select name="tipo" defaultValue={t?.tipo ?? "alta"} className="campo">{TIPOS.map((x) => <option key={x}>{x}</option>)}</select></Campo>
        <Campo rotulo="Primeira noite"><input type="date" name="inicio" defaultValue={t?.inicio} className="campo" /></Campo>
        <Campo rotulo="Data final (exclusiva)" dica="Primeira noite que já NÃO pertence à temporada."><input type="date" name="fim" defaultValue={t?.fim} className="campo" /></Campo>
        <Campo rotulo="Modo"><select name="modo" defaultValue={t?.modo ?? "fixo"} className="campo"><option value="fixo">Preço fixo por noite (R$)</option><option value="percentual">Ajuste percentual (%)</option></select></Campo>
        <Campo rotulo="Valor" dica="R$ no modo fixo; % (pode ser negativo) no percentual."><input name="valor" defaultValue={t ? (t.modo === "fixo" ? reaisParaCampo(t.valor) : String(t.valor / 100)) : ""} className="campo" /></Campo>
        <Campo rotulo="Prioridade" dica="Maior vence quando há sobreposição."><input type="number" name="prioridade" defaultValue={t?.prioridade ?? 0} className="campo" /></Campo>
        <Campo rotulo="Aplica-se a"><select name="suite_id" defaultValue={t?.suite_id ?? ""} className="campo"><option value="">Todas as suítes</option>{suites.map((s) => <option key={s.id} value={s.id}>{s.numero} {s.nome}</option>)}</select></Campo>
        <Campo rotulo="Ou categoria"><select name="categoria_id" defaultValue={t?.categoria_id ?? ""} className="campo"><option value="">—</option>{categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></Campo>
        <Campo rotulo="Mín. noites"><input type="number" name="noites_min" defaultValue={t?.noites_min ?? ""} className="campo" /></Campo>
        <Campo rotulo="Máx. noites"><input type="number" name="noites_max" defaultValue={t?.noites_max ?? ""} className="campo" /></Campo>
        <Campo rotulo="Descrição (pacotes)"><input name="descricao" defaultValue={t?.descricao} className="campo" /></Campo>
      </div>
      <div className="mt-2 flex flex-wrap gap-4"><Interruptor nome="ativo" rotulo="Ativa" marcado={t ? !!t.ativo : true} /><Interruptor nome="publica" rotulo="Exibir como pacote no site" marcado={!!t?.publica} /></div>
    </>
  );
  return (
    <div className="space-y-5">
      <Cabecalho titulo="Tarifas e temporadas" descricao="Ordem de cálculo por noite: tarifa manual → temporada (maior prioridade) → preço do dia da semana → preço base. Alterações não mudam reservas já feitas." />

      <Bloco titulo="Temporadas, feriados e pacotes" acoes={<Expansivel resumo="+ Nova temporada"><FormAdmin acao={salvarTemporada} botao="Criar temporada">{camposTemporada()}</FormAdmin></Expansivel>}>
        {temporadas.length ? (
          <ul className="divide-y divide-borda">{temporadas.map((t) => (
            <li key={t.id} className="py-3">
              <Expansivel resumo={<span className="flex flex-wrap items-center gap-2"><b>{t.nome}</b> <Etiqueta>{t.tipo}</Etiqueta> {formatarDataCurta(t.inicio)} → {formatarDataCurta(t.fim)} · {valorTemp(t)} {!t.ativo && <Etiqueta cor="vermelho">inativa</Etiqueta>} {!!t.publica && <Etiqueta cor="azul">pacote no site</Etiqueta>}</span>}>
                <FormAdmin acao={salvarTemporada} botao="Salvar">{camposTemporada(t)}</FormAdmin>
              </Expansivel>
            </li>
          ))}</ul>
        ) : <Vazio>Nenhuma temporada futura.</Vazio>}
      </Bloco>

      <Bloco titulo="Tarifa manual por noite">
        <FormAdmin acao={tarifaManual} botao="Aplicar" className="grid gap-3 sm:grid-cols-4">
          <Campo rotulo="Primeira noite"><input type="date" name="inicio" defaultValue={hoje} className="campo" /></Campo>
          <Campo rotulo="Até (exclusivo)"><input type="date" name="fim" defaultValue={somarDias(hoje, 1)} className="campo" /></Campo>
          <Campo rotulo="Preço por noite (R$)"><input name="preco" className="campo" /></Campo>
          <Campo rotulo="Motivo"><input name="motivo" className="campo" /></Campo>
          <fieldset className="sm:col-span-4"><legend className="rotulo">Suítes</legend><div className="flex flex-wrap gap-3">{suites.map((s) => <label key={s.id} className="flex gap-1 text-sm"><input type="checkbox" name="suite" value={s.id} /> {s.numero} {s.nome}</label>)}</div></fieldset>
          <label className="flex gap-2 text-sm sm:col-span-4"><input type="checkbox" name="remover" value="1" /> Remover tarifas manuais do período (em vez de aplicar)</label>
        </FormAdmin>
        {manuais.length > 0 && (
          <table className="mt-4 w-full text-sm"><thead><tr className="text-left text-suave"><th>Noite</th><th>Suíte</th><th>Preço</th><th>Motivo</th></tr></thead>
            <tbody>{manuais.map((m) => <tr key={`${m.suite_id}:${m.noite}`} className="border-t border-borda"><td>{formatarDataCurta(m.noite)}</td><td>{nomeSuite.get(m.suite_id) ?? m.suite_id}</td><td>{formatarPreco(m.preco)}</td><td>{m.motivo}</td></tr>)}</tbody></table>
        )}
      </Bloco>

      <Bloco titulo="Restrições de datas" acoes={<Expansivel resumo="+ Nova restrição">
        <FormAdmin acao={salvarRestricao} botao="Criar" className="grid gap-3 sm:grid-cols-4">
          <Campo rotulo="De"><input type="date" name="inicio" className="campo" /></Campo>
          <Campo rotulo="Até (inclusive)"><input type="date" name="fim" className="campo" /></Campo>
          <Campo rotulo="Suíte"><select name="suite_id" className="campo"><option value="">Todas</option>{suites.map((s) => <option key={s.id} value={s.id}>{s.numero} {s.nome}</option>)}</select></Campo>
          <Campo rotulo="Mín. noites para chegada"><input type="number" name="noites_min" className="campo" /></Campo>
          <div className="flex flex-wrap gap-4 sm:col-span-4"><Interruptor nome="fechado_venda" rotulo="Fechado para venda" /><Interruptor nome="fechado_chegada" rotulo="Sem chegada (CTA)" /><Interruptor nome="fechado_saida" rotulo="Sem saída (CTD)" /></div>
          <Campo rotulo="Motivo" className="sm:col-span-4"><input name="motivo" className="campo" /></Campo>
        </FormAdmin>
      </Expansivel>}>
        {restricoes.length ? (
          <table className="w-full text-sm"><thead><tr className="text-left text-suave"><th>Data</th><th>Suíte</th><th>Regras</th><th>Motivo</th><th /></tr></thead>
            <tbody>{restricoes.map((r) => (
              <tr key={r.id} className="border-t border-borda">
                <td className="py-1">{formatarDataCurta(r.data)}</td><td>{r.suite_id ? nomeSuite.get(r.suite_id) : "Todas"}</td>
                <td className="space-x-1">{!!r.fechado_venda && <Etiqueta cor="vermelho">fechado</Etiqueta>}{!!r.fechado_chegada && <Etiqueta cor="ambar">sem chegada</Etiqueta>}{!!r.fechado_saida && <Etiqueta cor="ambar">sem saída</Etiqueta>}{r.noites_min && <Etiqueta>mín. {r.noites_min}</Etiqueta>}</td>
                <td>{r.motivo}</td>
                <td><FormAdmin acao={removerRestricao} botao="Remover" perigo><input type="hidden" name="id" value={r.id} /></FormAdmin></td>
              </tr>
            ))}</tbody></table>
        ) : <Vazio>Nenhuma restrição futura.</Vazio>}
      </Bloco>

      <Bloco titulo="Regras automáticas de desconto" acoes={<Expansivel resumo="+ Nova regra">
        <FormAdmin acao={salvarRegraDesconto} botao="Criar" className="grid gap-3 sm:grid-cols-4">
          <Campo rotulo="Nome"><input name="nome" className="campo" /></Campo>
          <Campo rotulo="Tipo"><select name="tipo" className="campo">{Object.entries(REGRAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
          <Campo rotulo="Parâmetro"><input type="number" name="parametro" min={1} defaultValue={3} className="campo" /></Campo>
          <Campo rotulo="Desconto (%)"><input name="percentual" className="campo" /></Campo>
          <div className="flex gap-4 sm:col-span-4"><Interruptor nome="acumulavel" rotulo="Acumulável com outras regras/cupons" /><Interruptor nome="ativo" rotulo="Ativa" marcado /></div>
        </FormAdmin>
      </Expansivel>}>
        {regras.length ? (
          <ul className="divide-y divide-borda">{regras.map((r) => (
            <li key={r.id} className="py-2">
              <FormAdmin acao={salvarRegraDesconto} botao="Salvar" className="grid gap-3 sm:grid-cols-6 sm:items-end">
                <input type="hidden" name="id" value={r.id} />
                <Campo rotulo="Nome"><input name="nome" defaultValue={r.nome} className="campo" /></Campo>
                <Campo rotulo="Tipo"><select name="tipo" defaultValue={r.tipo} className="campo">{Object.entries(REGRAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
                <Campo rotulo="Parâmetro"><input type="number" name="parametro" defaultValue={r.parametro} className="campo" /></Campo>
                <Campo rotulo="%"><input name="percentual" defaultValue={String(r.percentual_bps / 100)} className="campo" /></Campo>
                <Interruptor nome="acumulavel" rotulo="Acumulável" marcado={!!r.acumulavel} />
                <Interruptor nome="ativo" rotulo="Ativa" marcado={!!r.ativo} />
              </FormAdmin>
            </li>
          ))}</ul>
        ) : <Vazio>Nenhuma regra. Descontos só existem se você criá-los.</Vazio>}
      </Bloco>
    </div>
  );
}
