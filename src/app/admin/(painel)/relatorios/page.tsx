import Link from "next/link";
import { FiltroPeriodo } from "@/components/admin/filtro-periodo";
import { Bloco, Cabecalho, Indicador, Vazio } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco } from "@/lib/db";
import { formatarPreco } from "@/lib/format";
import { indicadores, receitaPorCanal, receitaPorSuite } from "@/lib/motor/relatorios";
import { lerPeriodo } from "@/lib/periodo";

export const metadata = { title: "Relatórios" };
const pct = (x: number) => `${(x * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

export default async function Relatorios({ searchParams }: PageProps<"/admin/relatorios">) {
  await exigirPermissao("financeiro.ver");
  const { inicio, fim } = lerPeriodo(await searchParams);
  const db = await banco();
  const [ind, canais, suites] = await Promise.all([indicadores(db, inicio, fim), receitaPorCanal(db, inicio, fim), receitaPorSuite(db, inicio, fim)]);
  const csv = (tipo: string) => `/admin/relatorios/csv?tipo=${tipo}&inicio=${inicio}&fim=${fim}`;
  return (
    <div className="space-y-5">
      <Cabecalho titulo="Relatórios" descricao="Ocupação = noites vendidas ÷ noites disponíveis (descontando bloqueios de manutenção, interdição e uso próprio). ADR = diárias ÷ noites vendidas. RevPAR = diárias ÷ noites disponíveis. Cortesias e uso próprio não entram na receita." />
      <FiltroPeriodo inicio={inicio} fim={fim} extra={<span className="flex gap-3 text-sm"><Link className="link" href={csv("reservas")}>CSV de reservas</Link><Link className="link" href={csv("hospedes")}>CSV de hóspedes</Link><Link className="link" href={csv("pagamentos")}>CSV de pagamentos</Link></span>} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador rotulo="Ocupação" valor={pct(ind.ocupacao)} detalhe={`${ind.noitesVendidas} de ${ind.noitesDisponiveis} noites`} />
        <Indicador rotulo="ADR (diária média)" valor={formatarPreco(ind.adr)} />
        <Indicador rotulo="RevPAR" valor={formatarPreco(ind.revpar)} />
        <Indicador rotulo="Receita de diárias" valor={formatarPreco(ind.receitaDiarias)} />
        <Indicador rotulo="Reservas (por chegada)" valor={ind.reservas} />
        <Indicador rotulo="Cancelamentos" valor={ind.canceladas} />
        <Indicador rotulo="Não comparecimentos" valor={ind.noShow} />
        <Indicador rotulo="Estadia média" valor={`${ind.estadiaMedia.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} noites`} detalhe={`${ind.suites} suíte(s) vendável(is), ${ind.noitesBloqueadas} noite(s) bloqueada(s)`} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Bloco titulo="Por canal">
          {canais.length ? <table className="w-full text-sm"><thead><tr className="text-left text-suave"><th>Canal</th><th>Reservas</th><th className="text-right">Total</th></tr></thead><tbody>{canais.map((c) => <tr key={c.canal} className="border-t border-borda"><td className="py-1">{c.canal}</td><td>{c.reservas}</td><td className="text-right">{formatarPreco(c.total)}</td></tr>)}</tbody></table> : <Vazio>Sem reservas no período.</Vazio>}
        </Bloco>
        <Bloco titulo="Por suíte">
          {suites.length ? <table className="w-full text-sm"><thead><tr className="text-left text-suave"><th>Suíte</th><th>Noites</th><th className="text-right">Diárias</th></tr></thead><tbody>{suites.map((s) => <tr key={s.suite} className="border-t border-borda"><td className="py-1">{s.suite}</td><td>{s.noites}</td><td className="text-right">{formatarPreco(s.receita)}</td></tr>)}</tbody></table> : <Vazio>Sem noites vendidas no período.</Vazio>}
        </Bloco>
      </div>
    </div>
  );
}
