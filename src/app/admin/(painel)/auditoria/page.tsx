import { Cabecalho, Vazio } from "@/components/admin/ui";
import { listarAuditoria } from "@/lib/auditoria";
import { exigirPermissao } from "@/lib/auth";
import { formatarDataHora } from "@/lib/format";

export const metadata = { title: "Auditoria" };
const s = (v: unknown) => (typeof v === "string" ? v.slice(0, 80) : undefined);

export default async function Auditoria({ searchParams }: PageProps<"/admin/auditoria">) {
  await exigirPermissao("auditoria");
  const sp = await searchParams;
  const filtro = { busca: s(sp.q), acao: s(sp.acao), ator: ["usuario", "cliente", "sistema"].includes(String(sp.ator)) ? String(sp.ator) : undefined, de: s(sp.de), ate: s(sp.ate), limite: 300 };
  const registros = await listarAuditoria(filtro);
  return (
    <div className="space-y-5">
      <Cabecalho titulo="Auditoria" descricao="Registro imutável das ações relevantes: quem, quando, o quê, antes e depois. Senhas e tokens nunca são registrados." />
      <form method="get" className="flex flex-wrap items-end gap-2">
        <input name="q" defaultValue={filtro.busca} placeholder="Buscar (código, alvo…)" className="campo max-w-xs" />
        <input name="acao" defaultValue={filtro.acao} placeholder="Ação (ex.: reserva.)" className="campo max-w-48" />
        <select name="ator" defaultValue={filtro.ator ?? ""} className="campo max-w-40"><option value="">Todos</option><option value="usuario">Equipe</option><option value="cliente">Hóspedes</option><option value="sistema">Sistema</option></select>
        <input type="date" name="de" defaultValue={filtro.de} className="campo max-w-40" /><input type="date" name="ate" defaultValue={filtro.ate} className="campo max-w-40" />
        <button className="botao-sec">Filtrar</button>
      </form>
      {registros.length ? (
        <div className="cartao overflow-x-auto"><table className="w-full text-sm">
          <thead><tr className="text-left text-suave"><th className="px-3 py-2">Quando</th><th>Quem</th><th>Ação</th><th>Alvo</th><th>Detalhes</th></tr></thead>
          <tbody>{registros.map((r) => (
            <tr key={r.id} className="border-t border-borda align-top">
              <td className="whitespace-nowrap px-3 py-1">{formatarDataHora(r.em)}</td><td>{r.ator_nome}</td><td><code>{r.acao}</code></td><td>{r.alvo}</td>
              <td className="max-w-md">{(r.antes || r.depois || r.motivo) && <details><summary className="cursor-pointer text-suave">ver</summary>{r.motivo && <p>Motivo: {r.motivo}</p>}{r.antes && <pre className="overflow-x-auto whitespace-pre-wrap text-xs">antes: {r.antes.slice(0, 2000)}</pre>}{r.depois && <pre className="overflow-x-auto whitespace-pre-wrap text-xs">depois: {r.depois.slice(0, 2000)}</pre>}</details>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <Vazio>Nenhum registro.</Vazio>}
    </div>
  );
}
