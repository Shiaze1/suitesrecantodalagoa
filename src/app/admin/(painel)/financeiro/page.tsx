import Link from "next/link";
import { conciliarAgora } from "@/app/admin/acoes-operacao";
import { FiltroPeriodo } from "@/components/admin/filtro-periodo";
import { FormAdmin } from "@/components/admin/form-admin";
import { Aviso, Bloco, Cabecalho, Etiqueta, Indicador, Vazio } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco, todas } from "@/lib/db";
import { formatarDataHora, formatarPreco } from "@/lib/format";
import { formatarDataCurta } from "@/lib/hospedagem/datas";
import { aReceber, caixa } from "@/lib/motor/relatorios";
import { inicioISO, lerPeriodo } from "@/lib/periodo";
import { METODO, STATUS_PAG_ITEM } from "@/lib/rotulos";

export const metadata = { title: "Financeiro" };

type Pag = { id: number; codigo: string; nome: string; provedor: string; metodo: string; status: string; valor: number; valor_recebido: number; valor_estornado: number; parcelas: number; criado_em: string; pago_em: string | null };
type Est = { id: number; codigo: string; valor: number; status: string; motivo: string; erro: string | null; criado_em: string };
type Div = { codigo: string; nome: string; divergencia: string; status_pagamento: string };

export default async function Financeiro({ searchParams }: PageProps<"/admin/financeiro">) {
  const u = await exigirPermissao("financeiro.ver");
  const sp = await searchParams;
  const { inicio, fim } = lerPeriodo(sp);
  const de = inicioISO(inicio), ate = inicioISO(fim);
  const db = await banco();
  const [cx, receber, pagamentos, estornos, divergencias] = await Promise.all([
    caixa(db, de, ate, inicio, fim),
    aReceber(db),
    todas<Pag>(db, `SELECT p.id, r.codigo, h.nome, p.provedor, p.metodo, p.status, p.valor, p.valor_recebido, p.valor_estornado, p.parcelas, p.criado_em, p.pago_em
      FROM pagamentos p JOIN reservas r ON r.id = p.reserva_id JOIN hospedes h ON h.id = r.hospede_id WHERE p.criado_em >= ? AND p.criado_em < ? ORDER BY p.criado_em DESC LIMIT 300`, de, ate),
    todas<Est>(db, "SELECT e.id, r.codigo, e.valor, e.status, e.motivo, e.erro, e.criado_em FROM estornos e JOIN reservas r ON r.id = e.reserva_id WHERE e.criado_em >= ? OR e.status IN ('solicitado','falhou') ORDER BY e.criado_em DESC LIMIT 100", de),
    todas<Div>(db, "SELECT r.codigo, h.nome, r.divergencia, r.status_pagamento FROM reservas r JOIN hospedes h ON h.id = r.hospede_id WHERE r.divergencia IS NOT NULL OR r.status_pagamento = 'divergente' ORDER BY r.atualizado_em DESC LIMIT 50"),
  ]);
  const totalReceber = receber.reduce((t, r) => t + r.total - r.valor_pago, 0);
  return (
    <div className="space-y-5">
      <Cabecalho titulo="Financeiro" descricao="Valores confirmados pelo provedor ou lançados manualmente. Não substitui contabilidade nem emissão fiscal.">
        {u.permissoes.includes("financeiro.estornar") && <FormAdmin acao={conciliarAgora} botao="Conciliar com Mercado Pago"><span /></FormAdmin>}
      </Cabecalho>
      <FiltroPeriodo inicio={inicio} fim={fim} extra={<Link className="link text-sm" href={`/admin/relatorios/csv?tipo=pagamentos&inicio=${inicio}&fim=${fim}`}>Exportar pagamentos (CSV)</Link>} />
      {divergencias.length > 0 && (
        <Aviso tipo="erro"><b>Divergências para resolver</b>
          <ul className="mt-1 list-disc pl-5">{divergencias.map((d) => <li key={d.codigo}><Link className="link" href={`/admin/reservas/${d.codigo}`}>{d.codigo}</Link> — {d.nome}: {d.divergencia ?? d.status_pagamento}</li>)}</ul>
        </Aviso>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Indicador rotulo="Recebido" valor={formatarPreco(cx.recebido)} />
        <Indicador rotulo="Estornos" valor={formatarPreco(cx.estornos)} />
        <Indicador rotulo="Despesas" valor={formatarPreco(cx.despesas)} href="/admin/despesas" />
        <Indicador rotulo="Resultado de caixa" valor={formatarPreco(cx.resultado)} />
        <Indicador rotulo="A receber (saldos)" valor={formatarPreco(totalReceber)} detalhe={`${receber.length} reserva(s)`} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Bloco titulo="Recebido por forma de pagamento">
          {cx.porMetodo.length ? <ul className="text-sm">{cx.porMetodo.map((m) => <li key={m.metodo} className="flex justify-between border-b border-borda py-1"><span>{METODO[m.metodo] ?? m.metodo}</span><b>{formatarPreco(m.valor)}</b></li>)}</ul> : <Vazio>Nada recebido no período.</Vazio>}
        </Bloco>
        <Bloco titulo="Saldos a receber">
          {receber.length ? <ul className="max-h-72 overflow-y-auto text-sm">{receber.map((r) => <li key={r.codigo} className="flex justify-between border-b border-borda py-1"><span><Link className="link" href={`/admin/reservas/${r.codigo}`}>{r.codigo}</Link> {r.nome} · {formatarDataCurta(r.checkin)}</span><b>{formatarPreco(r.total - r.valor_pago)}</b></li>)}</ul> : <Vazio>Nenhum saldo pendente.</Vazio>}
        </Bloco>
      </div>
      <Bloco titulo="Pagamentos do período">
        {pagamentos.length ? (
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="text-left text-suave"><th>Data</th><th>Reserva</th><th>Hóspede</th><th>Forma</th><th>Status</th><th className="text-right">Valor</th><th className="text-right">Recebido</th><th className="text-right">Estornado</th></tr></thead>
            <tbody>{pagamentos.map((p) => (
              <tr key={p.id} className="border-t border-borda">
                <td className="py-1">{formatarDataHora(p.criado_em)}</td>
                <td><Link className="link" href={`/admin/reservas/${p.codigo}`}>{p.codigo}</Link></td>
                <td>{p.nome}</td>
                <td>{METODO[p.metodo] ?? p.metodo}{p.parcelas > 1 && ` ${p.parcelas}x`}{p.provedor === "simulado" && <> <Etiqueta cor="ambar">teste</Etiqueta></>}</td>
                <td><Etiqueta cor={STATUS_PAG_ITEM[p.status]?.[1]}>{STATUS_PAG_ITEM[p.status]?.[0] ?? p.status}</Etiqueta></td>
                <td className="text-right">{formatarPreco(p.valor)}</td><td className="text-right">{formatarPreco(p.valor_recebido)}</td><td className="text-right">{p.valor_estornado ? formatarPreco(p.valor_estornado) : "—"}</td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <Vazio>Nenhum pagamento no período.</Vazio>}
      </Bloco>
      <Bloco titulo="Estornos">
        {estornos.length ? <ul className="text-sm">{estornos.map((e) => <li key={e.id} className="flex flex-wrap gap-2 border-b border-borda py-1"><span>{formatarDataHora(e.criado_em)}</span><Link className="link" href={`/admin/reservas/${e.codigo}`}>{e.codigo}</Link><b>{formatarPreco(e.valor)}</b><Etiqueta cor={e.status === "falhou" ? "vermelho" : e.status === "solicitado" ? "ambar" : "verde"}>{e.status}</Etiqueta><span className="text-suave">{e.motivo}{e.erro && ` — ${e.erro}`}</span></li>)}</ul> : <Vazio>Nenhum estorno.</Vazio>}
      </Bloco>
    </div>
  );
}
