import Link from "next/link";
import { Cabecalho, Etiqueta, Vazio } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco, todas } from "@/lib/db";
import { formatarDataCurta } from "@/lib/hospedagem/datas";
import { formatarPreco } from "@/lib/format";
import { listarReservas } from "@/lib/motor/reservas";
import { STATUS_ESTADIA, STATUS_PAGAMENTO, STATUS_RESERVA } from "@/lib/rotulos";

export const metadata = { title: "Reservas" };
const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function Reservas({ searchParams }: PageProps<"/admin/reservas">) {
  const u = await exigirPermissao("reservas.ver");
  const sp = await searchParams;
  const db = await banco();
  const f = { busca: um(sp.q), status: um(sp.status), estadia: um(sp.estadia), canal: um(sp.canal), de: um(sp.de), ate: um(sp.ate) };
  const [lista, canais] = await Promise.all([listarReservas(db, { ...f, limite: 300 }), todas<{ id: string; nome: string }>(db, "SELECT id, nome FROM canais_reserva ORDER BY nome")]);
  return (
    <div>
      <Cabecalho titulo="Reservas" descricao="Busque por código, nome, e-mail, telefone ou código externo.">
        {u.permissoes.includes("reservas.lancar") && <Link href="/admin/reservas/nova" className="botao">Nova reserva</Link>}
      </Cabecalho>
      <form className="cartao mb-4 grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-7">
        <input name="q" defaultValue={f.busca} placeholder="Buscar…" className="campo lg:col-span-2" aria-label="Buscar" />
        <select name="status" defaultValue={f.status} className="campo" aria-label="Status"><option value="">Todos os status</option>{Object.entries(STATUS_RESERVA).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select>
        <select name="estadia" defaultValue={f.estadia} className="campo" aria-label="Estadia"><option value="">Toda estadia</option>{Object.entries(STATUS_ESTADIA).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select>
        <select name="canal" defaultValue={f.canal} className="campo" aria-label="Canal"><option value="">Todos os canais</option>{canais.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
        <input type="date" name="de" defaultValue={f.de} className="campo" aria-label="A partir de" />
        <button className="botao">Filtrar</button>
      </form>
      {!lista.length ? <Vazio>Nenhuma reserva encontrada.</Vazio> : (
        <div className="cartao overflow-x-auto">
          <table className="tabela w-full text-sm">
            <thead><tr><th>Código</th><th>Hóspede</th><th>Suíte</th><th>Período</th><th>Canal</th><th>Reserva</th><th>Pagamento</th><th>Estadia</th><th className="text-right">Total</th></tr></thead>
            <tbody>
              {lista.map((r) => (
                <tr key={r.id} className="border-t border-borda">
                  <td className="px-3 py-2"><Link href={`/admin/reservas/${r.codigo}`} className="link font-mono">{r.codigo}</Link></td>
                  <td className="px-3 py-2">{r.hospede.nome}</td>
                  <td className="px-3 py-2">{r.unidades.map((x) => x.numero).join(", ")}</td>
                  <td className="whitespace-nowrap px-3 py-2">{formatarDataCurta(r.checkin)} → {formatarDataCurta(r.checkout)}</td>
                  <td className="px-3 py-2">{r.canalId}</td>
                  <td className="px-3 py-2"><Etiqueta cor={STATUS_RESERVA[r.statusReserva]?.[1]}>{STATUS_RESERVA[r.statusReserva]?.[0]}</Etiqueta></td>
                  <td className="px-3 py-2"><Etiqueta cor={STATUS_PAGAMENTO[r.statusPagamento]?.[1]}>{STATUS_PAGAMENTO[r.statusPagamento]?.[0]}</Etiqueta></td>
                  <td className="px-3 py-2"><Etiqueta cor={STATUS_ESTADIA[r.statusEstadia]?.[1]}>{STATUS_ESTADIA[r.statusEstadia]?.[0]}</Etiqueta></td>
                  <td className="px-3 py-2 text-right">{formatarPreco(r.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
