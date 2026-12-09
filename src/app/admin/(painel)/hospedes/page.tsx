import Link from "next/link";
import { Cabecalho, Vazio } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco, todas } from "@/lib/db";
import { formatarTelefone } from "@/lib/format";

export const metadata = { title: "Hóspedes" };

export default async function Hospedes({ searchParams }: PageProps<"/admin/hospedes">) {
  await exigirPermissao("reservas.ver");
  const q = String((await searchParams).q ?? "").trim().slice(0, 80);
  const t = `%${q}%`;
  const lista = await todas<{ id: number; nome: string; email: string | null; telefone: string | null; reservas: number; ultima: string | null; anonimizado_em: string | null }>(await banco(),
    `SELECT h.id, h.nome, h.email, h.telefone, h.anonimizado_em, COUNT(r.id) AS reservas, MAX(r.checkin) AS ultima FROM hospedes h LEFT JOIN reservas r ON r.hospede_id = h.id
     ${q ? "WHERE h.nome LIKE ? OR h.email LIKE ? OR h.telefone LIKE ?" : ""} GROUP BY h.id ORDER BY ultima DESC NULLS LAST, h.id DESC LIMIT 200`, ...(q ? [t, t, t] : []));
  return (
    <div>
      <Cabecalho titulo="Hóspedes" descricao="Cadastro reaproveitado entre reservas. Hóspedes com mesmo nome NÃO são unidos automaticamente." />
      <form className="mb-4 flex gap-2"><input name="q" defaultValue={q} placeholder="Nome, e-mail ou telefone" className="campo max-w-md" aria-label="Buscar hóspede" /><button className="botao">Buscar</button></form>
      {lista.length ? (
        <div className="cartao overflow-x-auto">
          <table className="tabela w-full text-sm">
            <thead><tr><th>Nome</th><th>E-mail</th><th>Telefone</th><th>Reservas</th><th>Última entrada</th></tr></thead>
            <tbody>{lista.map((h) => (
              <tr key={h.id} className="border-t border-borda">
                <td className="px-3 py-2"><Link className="link" href={`/admin/hospedes/${h.id}`}>{h.nome}</Link></td>
                <td className="px-3 py-2">{h.email ?? "—"}</td><td className="px-3 py-2">{h.telefone ? formatarTelefone(h.telefone) : "—"}</td>
                <td className="px-3 py-2">{h.reservas}</td><td className="px-3 py-2">{h.ultima ?? "—"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <Vazio>Nenhum hóspede encontrado.</Vazio>}
    </div>
  );
}
