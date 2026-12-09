import { salvarCupom, salvarServico } from "@/app/admin/acoes-catalogo";
import { FormAdmin } from "@/components/admin/form-admin";
import { Bloco, Cabecalho, Campo, Etiqueta, Expansivel, Interruptor, Vazio } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco, todas } from "@/lib/db";
import { formatarPreco, reaisParaCampo } from "@/lib/format";

export const metadata = { title: "Cupons e serviços" };

type Cupom = { codigo: string; tipo: string; valor: number; limite_usos: number | null; limite_por_hospede: number | null; compra_de: string | null; compra_ate: string | null; estadia_de: string | null; estadia_ate: string | null; valor_minimo: number; noites_min: number; acumulavel: number; ativo: number; descricao: string; usos: number };
type Servico = { id: number; nome: string; descricao: string; preco: number; cobranca: string; max_quantidade: number; regras: string; publico: number; ativo: number; ordem: number };
const COBRANCA: Record<string, string> = { reserva: "por reserva", pessoa: "por pessoa", diaria: "por noite", quantidade: "por unidade" };

function CamposCupom({ c }: { c?: Cupom }) {
  return (
    <div className="grid gap-3 sm:grid-cols-4">
      <Campo rotulo="Código"><input name="codigo" defaultValue={c?.codigo} readOnly={!!c} className="campo uppercase" /></Campo>
      <Campo rotulo="Tipo"><select name="tipo" defaultValue={c?.tipo ?? "percentual"} className="campo"><option value="percentual">Percentual (%)</option><option value="fixo">Valor fixo (R$)</option></select></Campo>
      <Campo rotulo="Valor"><input name="valor" defaultValue={c ? (c.tipo === "fixo" ? reaisParaCampo(c.valor) : String(c.valor / 100)) : ""} className="campo" /></Campo>
      <Campo rotulo="Valor mínimo da reserva (R$)"><input name="valor_minimo" defaultValue={reaisParaCampo(c?.valor_minimo)} className="campo" /></Campo>
      <Campo rotulo="Limite total de usos"><input type="number" name="limite_usos" defaultValue={c?.limite_usos ?? ""} className="campo" /></Campo>
      <Campo rotulo="Limite por hóspede"><input type="number" name="limite_por_hospede" defaultValue={c?.limite_por_hospede ?? ""} className="campo" /></Campo>
      <Campo rotulo="Mín. noites"><input type="number" name="noites_min" defaultValue={c?.noites_min ?? 1} className="campo" /></Campo>
      <Campo rotulo="Descrição interna"><input name="descricao" defaultValue={c?.descricao} className="campo" /></Campo>
      <Campo rotulo="Compra de"><input type="date" name="compra_de" defaultValue={c?.compra_de ?? ""} className="campo" /></Campo>
      <Campo rotulo="Compra até"><input type="date" name="compra_ate" defaultValue={c?.compra_ate ?? ""} className="campo" /></Campo>
      <Campo rotulo="Estadia de"><input type="date" name="estadia_de" defaultValue={c?.estadia_de ?? ""} className="campo" /></Campo>
      <Campo rotulo="Estadia até"><input type="date" name="estadia_ate" defaultValue={c?.estadia_ate ?? ""} className="campo" /></Campo>
      <div className="flex gap-4 sm:col-span-4"><Interruptor nome="acumulavel" rotulo="Acumulável com descontos automáticos" marcado={!!c?.acumulavel} /><Interruptor nome="ativo" rotulo="Ativo" marcado={c ? !!c.ativo : true} /></div>
    </div>
  );
}

function CamposServico({ s }: { s?: Servico }) {
  return (
    <div className="grid gap-3 sm:grid-cols-4">
      {s && <input type="hidden" name="id" value={s.id} />}
      <Campo rotulo="Nome"><input name="nome" defaultValue={s?.nome} className="campo" /></Campo>
      <Campo rotulo="Preço (R$)"><input name="preco" defaultValue={reaisParaCampo(s?.preco)} className="campo" /></Campo>
      <Campo rotulo="Cobrança"><select name="cobranca" defaultValue={s?.cobranca ?? "reserva"} className="campo">{Object.entries(COBRANCA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
      <Campo rotulo="Qtd. máxima"><input type="number" name="max_quantidade" min={1} defaultValue={s?.max_quantidade ?? 1} className="campo" /></Campo>
      <Campo rotulo="Descrição" className="sm:col-span-2"><input name="descricao" defaultValue={s?.descricao} className="campo" /></Campo>
      <Campo rotulo="Regras/observações" className="sm:col-span-2"><input name="regras" defaultValue={s?.regras} className="campo" /></Campo>
      <Campo rotulo="Ordem"><input type="number" name="ordem" defaultValue={s?.ordem ?? 0} className="campo" /></Campo>
      <div className="flex gap-4 sm:col-span-3"><Interruptor nome="ativo" rotulo="Ativo" marcado={!!s?.ativo} /><Interruptor nome="publico" rotulo="Oferecer no site" marcado={!!s?.publico} /></div>
    </div>
  );
}

export default async function Comercial() {
  await exigirPermissao("comercial");
  const db = await banco();
  const [cupons, servicos] = await Promise.all([
    todas<Cupom>(db, "SELECT c.*, (SELECT COUNT(*) FROM reservas r WHERE r.cupom_codigo = c.codigo AND r.status_reserva <> 'cancelada') AS usos FROM cupons c ORDER BY c.ativo DESC, c.criado_em DESC"),
    todas<Servico>(db, "SELECT * FROM servicos_adicionais ORDER BY ordem, nome"),
  ]);
  return (
    <div className="space-y-5">
      <Cabecalho titulo="Cupons e serviços adicionais" descricao="Nada vem pré-cadastrado: crie somente cupons e serviços reais. O desconto é sempre recalculado no servidor." />
      <Bloco titulo="Cupons" acoes={<Expansivel resumo="+ Novo cupom"><FormAdmin acao={salvarCupom} botao="Criar cupom"><CamposCupom /></FormAdmin></Expansivel>}>
        {cupons.length ? <ul className="divide-y divide-borda">{cupons.map((c) => (
          <li key={c.codigo} className="py-3">
            <Expansivel resumo={<span className="flex flex-wrap items-center gap-2"><b className="font-mono">{c.codigo}</b> {c.tipo === "fixo" ? formatarPreco(c.valor) : `${c.valor / 100}%`} · {c.usos}{c.limite_usos ? `/${c.limite_usos}` : ""} uso(s) {!c.ativo && <Etiqueta cor="vermelho">inativo</Etiqueta>}</span>}>
              <FormAdmin acao={salvarCupom} botao="Salvar"><CamposCupom c={c} /></FormAdmin>
            </Expansivel>
          </li>
        ))}</ul> : <Vazio>Nenhum cupom.</Vazio>}
      </Bloco>
      <Bloco titulo="Serviços adicionais" acoes={<Expansivel resumo="+ Novo serviço"><FormAdmin acao={salvarServico} botao="Criar serviço"><CamposServico /></FormAdmin></Expansivel>}>
        {servicos.length ? <ul className="divide-y divide-borda">{servicos.map((s) => (
          <li key={s.id} className="py-3">
            <Expansivel resumo={<span className="flex flex-wrap items-center gap-2"><b>{s.nome}</b> {formatarPreco(s.preco)} {COBRANCA[s.cobranca]} {s.ativo ? (s.publico ? <Etiqueta cor="verde">no site</Etiqueta> : <Etiqueta>só balcão</Etiqueta>) : <Etiqueta cor="vermelho">inativo</Etiqueta>}</span>}>
              <FormAdmin acao={salvarServico} botao="Salvar"><CamposServico s={s} /></FormAdmin>
            </Expansivel>
          </li>
        ))}</ul> : <Vazio>Nenhum serviço adicional.</Vazio>}
      </Bloco>
    </div>
  );
}
