import Link from "next/link";
import { Aviso, Bloco, Cabecalho, Etiqueta, Indicador, Vazio } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { formatarDataLonga } from "@/lib/hospedagem/datas";
import { formatarPreco } from "@/lib/format";
import { pendenciasConfiguracao, resumoDoDia } from "@/lib/painel";
import { STATUS_PAGAMENTO, STATUS_SUITE } from "@/lib/rotulos";

export default async function Painel({ searchParams }: PageProps<"/admin">) {
  const u = await exigirPermissao("painel");
  const sp = await searchParams;
  const veReservas = u.permissoes.includes("reservas.ver");
  const r = veReservas || u.permissoes.includes("limpeza") ? await resumoDoDia() : null;
  const pend = u.permissoes.includes("configuracao") ? await pendenciasConfiguracao() : [];
  const graves = pend.filter((p) => p.grave);
  return (
    <div className="space-y-6">
      <Cabecalho titulo={`Olá, ${u.nome.split(" ")[0]}`} descricao={r ? formatarDataLonga(r.hoje) : undefined} />
      {sp.negado && <Aviso tipo="alerta">Você não tem permissão para acessar aquela área.</Aviso>}
      {pend.length > 0 && (
        <Aviso tipo={graves.length ? "erro" : "alerta"}>
          <strong>{pend.length} item(ns) de configuração pendente(s){graves.length ? `, ${graves.length} impedem a operação real` : ""}.</strong>{" "}
          <Link href="/admin/primeiros-passos" className="underline">Ver primeiros passos</Link>
        </Aviso>
      )}
      {r && veReservas && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <Indicador rotulo="Chegadas hoje" valor={r.chegadas.length} href="/admin/recepcao" />
            <Indicador rotulo="Saídas hoje" valor={r.saidas.length} href="/admin/recepcao" />
            <Indicador rotulo="Hospedados" valor={r.hospedados} />
            <Indicador rotulo="Ocupação hoje" valor={r.suites ? `${Math.round((r.ocupadasHoje / r.suites) * 100)}%` : "—"} detalhe={`${r.ocupadasHoje} de ${r.suites} suítes`} href="/admin/calendario" />
            <Indicador rotulo="Aguardando pagamento" valor={r.pendentes.length} href="/admin/reservas?status=pendente" />
            {u.permissoes.includes("financeiro.ver") && <Indicador rotulo="Recebido no mês" valor={formatarPreco(r.recebidoMes)} href="/admin/financeiro" />}
          </div>
          {(r.divergencias.length > 0 || r.conflitosIcal.length > 0) && (
            <Bloco titulo="Atenção">
              <ul className="space-y-2 text-sm">
                {r.divergencias.map((d) => <li key={d.codigo}><Etiqueta cor="vermelho">Divergência</Etiqueta> <Link className="link font-mono" href={`/admin/reservas/${d.codigo}`}>{d.codigo}</Link> — {d.divergencia}</li>)}
                {r.conflitosIcal.map((c, i) => <li key={i}><Etiqueta cor="ambar">iCal {c.canal_id}</Etiqueta> {c.inicio} → {c.fim}: {c.conflito}</li>)}
              </ul>
            </Bloco>
          )}
          <div className="grid gap-6 xl:grid-cols-2">
            <Bloco titulo="Chegadas de hoje">
              {r.chegadas.length ? (
                <ul className="divide-y divide-borda text-sm">
                  {r.chegadas.map((x) => (
                    <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span><Link href={`/admin/reservas/${x.codigo}`} className="font-semibold hover:underline">{x.nome}</Link> · {x.suites}</span>
                      <Etiqueta cor={STATUS_PAGAMENTO[x.status_pagamento]?.[1]}>{STATUS_PAGAMENTO[x.status_pagamento]?.[0]}{x.total > x.valor_pago ? ` · saldo ${formatarPreco(x.total - x.valor_pago)}` : ""}</Etiqueta>
                    </li>
                  ))}
                </ul>
              ) : <Vazio>Nenhuma chegada prevista para hoje.</Vazio>}
            </Bloco>
            <Bloco titulo="Saídas de hoje">
              {r.saidas.length ? (
                <ul className="divide-y divide-borda text-sm">
                  {r.saidas.map((x) => <li key={x.id} className="flex justify-between gap-2 py-2"><Link href={`/admin/reservas/${x.codigo}`} className="font-semibold hover:underline">{x.nome}</Link><span>{x.suites}</span></li>)}
                </ul>
              ) : <Vazio>Nenhuma saída prevista para hoje.</Vazio>}
            </Bloco>
          </div>
          {r.pendentes.length > 0 && (
            <Bloco titulo="Reservas aguardando pagamento (datas bloqueadas temporariamente)">
              <ul className="divide-y divide-borda text-sm">
                {r.pendentes.map((x) => <li key={x.id} className="flex flex-wrap justify-between gap-2 py-2"><span><Link href={`/admin/reservas/${x.codigo}`} className="font-mono hover:underline">{x.codigo}</Link> · {x.nome} · {x.suites}</span><span>{formatarPreco(x.total)}</span></li>)}
              </ul>
            </Bloco>
          )}
        </>
      )}
      {r && r.limpeza.length > 0 && (u.permissoes.includes("limpeza") || veReservas) && (
        <Bloco titulo="Suítes aguardando limpeza" acoes={<Link href="/admin/limpeza" className="link text-sm">Abrir limpeza</Link>}>
          <ul className="flex flex-wrap gap-2 text-sm">
            {r.limpeza.map((s) => <li key={s.nome}><Etiqueta cor={s.chegada ? "vermelho" : STATUS_SUITE[s.status_operacional]?.[1]}>{s.nome}: {STATUS_SUITE[s.status_operacional]?.[0]}{s.chegada ? " · chegada hoje" : ""}</Etiqueta></li>)}
          </ul>
        </Bloco>
      )}
    </div>
  );
}
