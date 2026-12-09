import type { Orcamento } from "@/lib/hospedagem/tarifas";
import { formatarDataCurta } from "@/lib/hospedagem/datas";
import { formatarPreco, plural } from "@/lib/format";

export function ResumoOrcamento({ o, unidades }: { o: Orcamento; unidades: { nome: string; subtotal: number; noites: { noite: string; valor: number }[] }[] }) {
  return (
    <div className="space-y-3 text-sm">
      {unidades.map((u) => (
        <details key={u.nome} className="group">
          <summary className="flex cursor-pointer justify-between gap-3">
            <span>{u.nome} · {plural(u.noites.length, "noite", "noites")} <span className="text-xs text-suave underline group-open:hidden">ver diárias</span></span>
            <span>{formatarPreco(u.subtotal)}</span>
          </summary>
          <ul className="mt-2 space-y-1 border-l-2 border-borda pl-3 text-xs text-suave">
            {u.noites.map((d) => <li key={d.noite} className="flex justify-between"><span>{formatarDataCurta(d.noite)}</span><span>{formatarPreco(d.valor)}</span></li>)}
          </ul>
        </details>
      ))}
      {o.descontos.map((d) => <p key={d.nome} className="flex justify-between text-green-800"><span>{d.nome}</span><span>− {formatarPreco(d.valor)}</span></p>)}
      {o.taxas.map((t) => <p key={t.nome} className="flex justify-between"><span>{t.nome}</span><span>{formatarPreco(t.valor)}</span></p>)}
      {o.servicos.map((s) => <p key={s.id} className="flex justify-between"><span>{s.nome}{s.quantidade > 1 ? ` × ${s.quantidade}` : ""}</span><span>{formatarPreco(s.total)}</span></p>)}
      <p className="flex justify-between border-t border-borda pt-3 text-lg font-semibold"><span>Total</span><span>{formatarPreco(o.total)}</span></p>
      {o.antecipado < o.total && (
        <div className="rounded-lg p-3" style={{ background: "var(--t-fundo2)" }}>
          <p className="flex justify-between font-semibold"><span>{o.antecipado > 0 ? "Pagar agora para garantir" : "Pagamento no local"}</span><span>{formatarPreco(o.antecipado)}</span></p>
          <p className="mt-1 flex justify-between text-suave"><span>Saldo (conforme condições)</span><span>{formatarPreco(o.saldo)}</span></p>
        </div>
      )}
    </div>
  );
}
