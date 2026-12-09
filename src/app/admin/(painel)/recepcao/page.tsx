import Link from "next/link";
import { Bloco, Cabecalho, Etiqueta, Vazio } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { formatarDataLonga } from "@/lib/hospedagem/datas";
import { formatarPreco } from "@/lib/format";
import { resumoDoDia } from "@/lib/painel";
import { banco, todas } from "@/lib/db";
import { STATUS_PAGAMENTO } from "@/lib/rotulos";

export const metadata = { title: "Recepção" };

export default async function Recepcao() {
  await exigirPermissao("recepcao");
  const r = await resumoDoDia();
  const hospedados = await todas<{ codigo: string; nome: string; checkout: string; total: number; valor_pago: number; suites: string }>(await banco(),
    `SELECT r.codigo, h.nome, r.checkout, r.total, r.valor_pago, (SELECT GROUP_CONCAT(s.nome, ', ') FROM reservas_unidades u JOIN suites s ON s.id = u.suite_id WHERE u.reserva_id = r.id) AS suites
     FROM reservas r JOIN hospedes h ON h.id = r.hospede_id WHERE r.status_estadia = 'hospedado' ORDER BY r.checkout`);
  const atrasados = await todas<{ codigo: string; nome: string; checkin: string }>(await banco(),
    "SELECT r.codigo, h.nome, r.checkin FROM reservas r JOIN hospedes h ON h.id = r.hospede_id WHERE r.status_reserva = 'confirmada' AND r.status_estadia = 'aguardando' AND r.checkin < ? AND r.checkout > ? ORDER BY r.checkin", r.hoje, r.hoje);
  const linha = (x: { codigo: string; nome: string; suites?: string; status_pagamento?: string; total?: number; valor_pago?: number }, acao: string) => (
    <li key={x.codigo} className="flex flex-wrap items-center justify-between gap-2 py-3">
      <span><strong>{x.nome}</strong> · {x.suites} <span className="font-mono text-xs text-suave">{x.codigo}</span></span>
      <span className="flex items-center gap-2">
        {x.status_pagamento && <Etiqueta cor={STATUS_PAGAMENTO[x.status_pagamento]?.[1]}>{STATUS_PAGAMENTO[x.status_pagamento]?.[0]}</Etiqueta>}
        {x.total != null && x.valor_pago != null && x.total > x.valor_pago && <Etiqueta cor="vermelho">saldo {formatarPreco(x.total - x.valor_pago)}</Etiqueta>}
        <Link href={`/admin/reservas/${x.codigo}`} className="botao !min-h-9 !py-1">{acao}</Link>
      </span>
    </li>
  );
  return (
    <div className="space-y-5">
      <Cabecalho titulo="Recepção" descricao={formatarDataLonga(r.hoje)} />
      {atrasados.length > 0 && <Bloco titulo="Chegadas atrasadas (sem check-in)"><ul className="divide-y divide-borda text-sm">{atrasados.map((x) => <li key={x.codigo} className="flex justify-between py-2"><span>{x.nome} (entrada {x.checkin})</span><Link className="link" href={`/admin/reservas/${x.codigo}`}>Check-in ou no-show</Link></li>)}</ul></Bloco>}
      <div className="grid gap-5 xl:grid-cols-2">
        <Bloco titulo={`Chegadas (${r.chegadas.length})`}>{r.chegadas.length ? <ul className="divide-y divide-borda text-sm">{r.chegadas.map((x) => linha(x, "Check-in"))}</ul> : <Vazio>Sem chegadas hoje.</Vazio>}</Bloco>
        <Bloco titulo={`Saídas (${r.saidas.length})`}>{r.saidas.length ? <ul className="divide-y divide-borda text-sm">{r.saidas.map((x) => linha(x, "Check-out"))}</ul> : <Vazio>Sem saídas hoje.</Vazio>}</Bloco>
      </div>
      <Bloco titulo={`Hospedados agora (${hospedados.length})`}>
        {hospedados.length ? <ul className="divide-y divide-borda text-sm">{hospedados.map((x) => linha(x, "Abrir"))}</ul> : <Vazio>Nenhum hóspede em estadia.</Vazio>}
      </Bloco>
    </div>
  );
}
