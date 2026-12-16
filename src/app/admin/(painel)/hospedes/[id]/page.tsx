import Link from "next/link";
import { notFound } from "next/navigation";
import { anonimizarHospede, salvarHospede } from "@/app/admin/acoes-reservas";
import { FormAdmin } from "@/components/admin/form-admin";
import { Bloco, Cabecalho, Campo, Etiqueta, Interruptor } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco, todas, uma } from "@/lib/db";
import { formatarPreco } from "@/lib/format";
import { STATUS_RESERVA } from "@/lib/rotulos";

export const metadata = { title: "Hóspede" };

export default async function Hospede({ params }: PageProps<"/admin/hospedes/[id]">) {
  const u = await exigirPermissao("reservas.ver");
  const id = Number((await params).id);
  const db = await banco();
  const h = await uma<Record<string, string | number | null>>(db, "SELECT * FROM hospedes WHERE id = ?", id);
  if (!h) notFound();
  const reservas = await todas<{ codigo: string; checkin: string; checkout: string; status_reserva: string; total: number }>(db, "SELECT codigo, checkin, checkout, status_reserva, total FROM reservas WHERE hospede_id = ? ORDER BY checkin DESC", id);
  const dados = u.permissoes.includes("hospedes.dados");
  const v = (k: string) => (h[k] == null ? "" : String(h[k]));
  return (
    <div className="space-y-5">
      <Cabecalho titulo={v("nome")} descricao={h.anonimizado_em ? "Dados anonimizados (LGPD)." : `${reservas.length} reserva(s)`} />
      {!h.anonimizado_em && u.permissoes.includes("reservas.lancar") && (
        <Bloco titulo="Cadastro">
          <FormAdmin acao={salvarHospede} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="hospede_id" value={id} />
            <Campo rotulo="Nome"><input name="nome" defaultValue={v("nome")} className="campo" /></Campo>
            <Campo rotulo="E-mail"><input name="email" defaultValue={v("email")} className="campo" /></Campo>
            <Campo rotulo="Telefone"><input name="telefone" defaultValue={v("telefone")} className="campo" /></Campo>
            <Campo rotulo="Nacionalidade"><input name="nacionalidade" defaultValue={v("nacionalidade")} className="campo" /></Campo>
            {dados && (
              <>
                <Campo rotulo="Tipo de documento"><select name="documento_tipo" defaultValue={v("documento_tipo") || "cpf"} className="campo"><option value="cpf">CPF</option><option value="passaporte">Passaporte</option><option value="rg">RG</option><option value="outro">Outro</option></select></Campo>
                <Campo rotulo="Documento"><input name="documento" defaultValue={v("documento")} className="campo" /></Campo>
              </>
            )}
            <Campo rotulo="Preferências"><textarea name="preferencias" defaultValue={v("preferencias")} className="campo" rows={2} /></Campo>
            <Campo rotulo="Observações internas"><textarea name="observacoes" defaultValue={v("observacoes")} className="campo" rows={2} /></Campo>
            <Interruptor nome="marketing" rotulo="Consentiu receber comunicações de marketing" marcado={!!h.consentimento_marketing} />
          </FormAdmin>
        </Bloco>
      )}
      <Bloco titulo="Histórico de reservas">
        <ul className="divide-y divide-borda text-sm">
          {reservas.map((r) => <li key={r.codigo} className="flex justify-between gap-2 py-2"><Link className="link font-mono" href={`/admin/reservas/${r.codigo}`}>{r.codigo}</Link><span>{r.checkin} → {r.checkout}</span><Etiqueta cor={STATUS_RESERVA[r.status_reserva]?.[1]}>{STATUS_RESERVA[r.status_reserva]?.[0]}</Etiqueta><span>{formatarPreco(r.total)}</span></li>)}
        </ul>
      </Bloco>
      {dados && !h.anonimizado_em && (
        <Bloco titulo="Privacidade (LGPD)">
          <p className="text-sm text-suave">Exporte os dados do titular ou anonimize-os mediante solicitação. Registros financeiros agregados são mantidos pelo prazo legal, sem identificação pessoal.</p>
          <div className="mt-3 flex flex-wrap items-start gap-4">
            <a href={`/admin/hospedes/${id}/exportar`} className="botao-contorno">Exportar dados (JSON)</a>
            <FormAdmin acao={anonimizarHospede} botao="Anonimizar dados" perigo className="flex items-end gap-2"><input type="hidden" name="hospede_id" value={id} /><input name="motivo" placeholder="Motivo / protocolo" className="campo" aria-label="Motivo" /></FormAdmin>
          </div>
        </Bloco>
      )}
    </div>
  );
}
