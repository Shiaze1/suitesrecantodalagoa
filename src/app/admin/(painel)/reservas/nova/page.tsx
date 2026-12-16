import { lancarReserva } from "@/app/admin/acoes-reservas";
import { FormAdmin } from "@/components/admin/form-admin";
import { Bloco, Cabecalho, Campo, Interruptor } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco, todas } from "@/lib/db";
import { listarSuites } from "@/lib/motor/catalogo";

export const metadata = { title: "Nova reserva" };
const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function NovaReserva({ searchParams }: PageProps<"/admin/reservas/nova">) {
  const u = await exigirPermissao("reservas.lancar");
  const sp = await searchParams;
  const db = await banco();
  const [suites, canais] = await Promise.all([listarSuites(db), todas<{ id: string; nome: string; externo: number }>(db, "SELECT id, nome, externo FROM canais_reserva WHERE ativo = 1 ORDER BY externo, nome")]);
  const pre = Number(um(sp.suite));
  return (
    <div className="max-w-4xl">
      <Cabecalho titulo="Nova reserva" descricao="Lançamento manual (WhatsApp, telefone, balcão) ou de canal externo. A disponibilidade é conferida no mesmo inventário do site: não há como sobrepor reservas." />
      <FormAdmin acao={lancarReserva} botao="Lançar reserva" className="space-y-5">
        <Bloco titulo="Período e acomodação">
          <div className="grid gap-4 sm:grid-cols-4">
            <Campo rotulo="Entrada"><input type="date" name="checkin" defaultValue={um(sp.checkin)} className="campo" required /></Campo>
            <Campo rotulo="Saída"><input type="date" name="checkout" defaultValue={um(sp.checkout)} className="campo" required /></Campo>
            <Campo rotulo="Adultos"><input type="number" name="adultos" min={1} defaultValue={2} className="campo" /></Campo>
            <Campo rotulo="Idades das crianças" dica="Separadas por vírgula, ex.: 4,9"><input name="idades" className="campo" placeholder="" /></Campo>
          </div>
          <fieldset className="mt-4">
            <legend className="rotulo mb-2">Suítes (marque uma ou mais)</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {suites.map((s) => <label key={s.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="suite" value={s.id} defaultChecked={s.id === pre} /> {s.numero} · {s.nome} <span className="text-suave">(até {s.capacidadeMax})</span></label>)}
            </div>
          </fieldset>
        </Bloco>
        <Bloco titulo="Hóspede responsável">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Nome completo"><input name="nome" className="campo" /></Campo>
            <Campo rotulo="E-mail"><input name="email" type="email" className="campo" /></Campo>
            <Campo rotulo="Telefone / WhatsApp"><input name="telefone" className="campo" /></Campo>
            <div className="grid grid-cols-[120px_1fr] gap-2">
              <Campo rotulo="Documento"><select name="documento_tipo" className="campo"><option value="cpf">CPF</option><option value="passaporte">Passaporte</option><option value="rg">RG</option><option value="outro">Outro</option></select></Campo>
              <Campo rotulo="Número"><input name="documento" className="campo" /></Campo>
            </div>
          </div>
        </Bloco>
        <Bloco titulo="Origem, situação e valores">
          <div className="grid gap-4 sm:grid-cols-3">
            <Campo rotulo="Canal"><select name="canal" className="campo" defaultValue="whatsapp">{canais.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></Campo>
            <Campo rotulo="Código no canal externo"><input name="codigo_externo" className="campo" /></Campo>
            <Campo rotulo="Situação"><select name="status" className="campo"><option value="confirmada">Confirmada</option><option value="pendente">Aguardando pagamento (bloqueio temporário)</option><option value="provisoria">Pré-reserva (bloqueio temporário)</option></select></Campo>
            <Campo rotulo="Prazo do bloqueio (horas)" dica="Só para aguardando pagamento / pré-reserva."><input type="number" name="horas_prazo" defaultValue={24} min={1} className="campo" /></Campo>
            <Campo rotulo="Tipo"><select name="tipo" className="campo"><option value="normal">Normal</option><option value="cortesia">Cortesia (valor zero)</option><option value="uso_proprio">Uso próprio</option></select></Campo>
            <Campo rotulo="Cupom"><input name="cupom" className="campo uppercase" /></Campo>
            {u.permissoes.includes("reservas.preco") && (
              <>
                <Campo rotulo="Total negociado (R$)" dica="Vazio = tarifa calculada."><input name="total_negociado" className="campo" inputMode="decimal" /></Campo>
                <Campo rotulo="Justificativa do preço" className="sm:col-span-2"><input name="motivo_preco" className="campo" /></Campo>
                <Campo rotulo="Antecipado exigido (R$)" dica="Vazio = conforme modelo de pagamento."><input name="antecipado" className="campo" inputMode="decimal" /></Campo>
              </>
            )}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Observações do hóspede"><textarea name="observacoes_cliente" rows={3} className="campo" /></Campo>
            <Campo rotulo="Observações internas"><textarea name="observacoes_internas" rows={3} className="campo" /></Campo>
          </div>
          <div className="mt-3"><Interruptor nome="enviar_email" rotulo="Enviar e-mail ao hóspede (confirmação ou link de pagamento)" /></div>
        </Bloco>
      </FormAdmin>
    </div>
  );
}
