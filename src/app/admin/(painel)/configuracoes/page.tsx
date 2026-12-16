import { salvarConfigReservas } from "@/app/admin/acoes-sistema";
import { FormAdmin } from "@/components/admin/form-admin";
import { Aviso, Bloco, Cabecalho, Campo, Interruptor } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { obterConfigReservas } from "@/lib/db";
import { reaisParaCampo } from "@/lib/format";
import { pendenciasPagamento } from "@/lib/pagamento";

export const metadata = { title: "Configurações de reservas" };

const AUTOMACOES: Record<string, string> = {
  expiracao: "Liberar reservas não pagas no prazo (essencial, sempre ativa)", voucher: "Enviar voucher ao confirmar", lembretePagamento: "Lembrar pagamento pendente",
  lembreteCheckin: "Lembrete de entrada (véspera)", lembreteCheckout: "Lembrete de saída", avaliacao: "Pedir avaliação após a saída", limpezaAposCheckout: "Criar tarefa de limpeza no check-out",
  alertaLimpeza: "Alertar limpeza pendente antes de chegada", alertaSaldo: "Alertar saldo pendente na chegada", conciliacao: "Conciliar pagamentos com o Mercado Pago", ical: "Sincronizar calendários iCal",
};

export default async function Configuracoes() {
  await exigirPermissao("configuracao");
  const [c, pend] = await Promise.all([obterConfigReservas(), pendenciasPagamento()]);
  const taxas = [...c.taxas, { nome: "", tipo: "reserva" as const, valor: 0 }, { nome: "", tipo: "reserva" as const, valor: 0 }];
  return (
    <div className="max-w-5xl space-y-5">
      <Cabecalho titulo="Configurações de reservas" descricao="Regras comerciais e operacionais. Alterações valem para novas reservas; as existentes mantêm o que foi contratado." />
      {pend.length > 0 && <Aviso tipo="alerta"><b>Pagamentos:</b> {pend.join(" ")} <a className="link" href="/admin/integracoes">Ver integrações</a></Aviso>}
      <FormAdmin acao={salvarConfigReservas} className="space-y-5" botao="Salvar configurações">
        <Bloco titulo="Vendas e horários">
          <Interruptor nome="vendasAbertas" rotulo="Vendas pelo site abertas" marcado={c.vendasAbertas} />
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            <Campo rotulo="Entrada a partir de"><input type="time" name="horaCheckin" defaultValue={c.horaCheckin ?? ""} className="campo" /></Campo>
            <Campo rotulo="Saída até"><input type="time" name="horaCheckout" defaultValue={c.horaCheckout ?? ""} className="campo" /></Campo>
            <Campo rotulo="Antecedência mínima (h)"><input type="number" name="antecedenciaMinHoras" defaultValue={c.antecedenciaMinHoras} className="campo" /></Campo>
            <Campo rotulo="Reservar até (dias à frente)"><input type="number" name="janelaMaxDias" defaultValue={c.janelaMaxDias} className="campo" /></Campo>
            <Campo rotulo="Máx. suítes por reserva"><input type="number" name="maxSuitesPorReserva" defaultValue={c.maxSuitesPorReserva} className="campo" /></Campo>
            <Campo rotulo="Reservas pendentes por pessoa"><input type="number" name="limitePendentesPorPessoa" defaultValue={c.limitePendentesPorPessoa} className="campo" /></Campo>
            <Campo rotulo="Crianças pagam a partir de (anos)" dica="Abaixo desta idade não pagam adicional."><input type="number" name="idadeGratuita" defaultValue={c.politicaCriancas.idadeGratuita} className="campo" /></Campo>
          </div>
        </Bloco>
        <Bloco titulo="Pagamento">
          <div className="grid gap-3 sm:grid-cols-4">
            <Campo rotulo="Modelo" className="sm:col-span-2"><select name="modeloPagamento" defaultValue={c.modeloPagamento} className="campo"><option value="integral">Pagamento integral antecipado</option><option value="sinal">Sinal percentual + saldo</option><option value="fixo">Valor fixo antecipado + saldo</option><option value="manual">Sem pagamento online (confirmação manual)</option></select></Campo>
            <Campo rotulo="Sinal (%)"><input name="sinal" defaultValue={String(c.sinalBps / 100)} className="campo" /></Campo>
            <Campo rotulo="Valor fixo (R$)"><input name="valorFixo" defaultValue={reaisParaCampo(c.valorFixo)} className="campo" /></Campo>
            <Campo rotulo="Saldo pago"><select name="saldoAte" defaultValue={c.saldoAte} className="campo"><option value="checkin">Na chegada</option><option value="dias_antes">Dias antes da chegada</option></select></Campo>
            <Campo rotulo="Dias antes"><input type="number" name="saldoDiasAntes" defaultValue={c.saldoDiasAntes} className="campo" /></Campo>
            <Campo rotulo="Prazo para pagar Pix (min)"><input type="number" name="minutosBloqueioPix" defaultValue={c.minutosBloqueioPix} className="campo" /></Campo>
            <Campo rotulo="Prazo para pagar cartão (min)"><input type="number" name="minutosBloqueioCartao" defaultValue={c.minutosBloqueioCartao} className="campo" /></Campo>
          </div>
          <div className="mt-3 flex flex-wrap gap-4"><Interruptor nome="metodo_pix" rotulo="Pix" marcado={c.metodos.pix} /><Interruptor nome="metodo_cartao" rotulo="Cartão (Checkout Pro)" marcado={c.metodos.cartao} /><Interruptor nome="metodo_boleto" rotulo="Boleto (desaconselhado: compensação lenta)" marcado={c.metodos.boleto} /></div>
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            <Campo rotulo="Parcelas no cartão (máx.)"><input type="number" name="parcelasMax" min={1} max={12} defaultValue={c.parcelasMax} className="campo" /></Campo>
            <Campo rotulo="Sem juros até"><input type="number" name="parcelasSemJuros" min={1} max={12} defaultValue={c.parcelasSemJuros} className="campo" /></Campo>
            <Campo rotulo="Juros ao mês (%)" dica="Confirme as condições contratadas no Mercado Pago."><input name="jurosMensal" defaultValue={String(c.jurosMensal / 100)} className="campo" /></Campo>
            <Campo rotulo="Parcela mínima (R$)"><input name="parcelaMinima" defaultValue={reaisParaCampo(c.parcelaMinima)} className="campo" /></Campo>
          </div>
          <div className="mt-3 flex flex-wrap gap-4"><Interruptor nome="confirmarPagamentoTardio" rotulo="Pagamento após o prazo: reconfirmar se as noites ainda estiverem livres (senão, estorno)" marcado={c.confirmarPagamentoTardio} /><Interruptor nome="cancelamentoOnline" rotulo="Hóspede pode solicitar cancelamento pelo site" marcado={c.cancelamentoOnline} /></div>
        </Bloco>
        <Bloco titulo="Taxas adicionais">
          <p className="mb-2 text-sm text-suave">Somente taxas reais (ex.: taxa de limpeza). Exibidas de forma discriminada antes do pagamento.</p>
          {taxas.map((t, i) => (
            <div key={i} className="mb-2 grid gap-2 sm:grid-cols-3">
              <input name="taxa_nome" defaultValue={t.nome} placeholder="Nome" className="campo" />
              <select name="taxa_tipo" defaultValue={t.tipo} className="campo"><option value="reserva">Por reserva (R$)</option><option value="noite">Por noite (R$)</option><option value="pessoa_noite">Por pessoa/noite (R$)</option><option value="percentual">Percentual (%)</option></select>
              <input name="taxa_valor" defaultValue={t.valor ? (t.tipo === "percentual" ? String(t.valor / 100) : reaisParaCampo(t.valor)) : ""} placeholder="Valor" className="campo" />
            </div>
          ))}
        </Bloco>
        <Bloco titulo="Automações">
          <div className="grid gap-2 sm:grid-cols-2">{Object.keys(c.automacoes).map((k) => <Interruptor key={k} nome={`auto_${k}`} rotulo={AUTOMACOES[k] ?? k} marcado={c.automacoes[k]} />)}</div>
        </Bloco>
      </FormAdmin>
    </div>
  );
}
