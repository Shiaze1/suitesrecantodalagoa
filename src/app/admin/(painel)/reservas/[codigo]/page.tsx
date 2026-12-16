import Link from "next/link";
import { notFound } from "next/navigation";
import * as A from "@/app/admin/acoes-reservas";
import { FormAdmin } from "@/components/admin/form-admin";
import { Aviso, Bloco, Cabecalho, Campo, Etiqueta, Expansivel, Interruptor } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco, todas } from "@/lib/db";
import { formatarDataCurta, formatarDataLonga } from "@/lib/hospedagem/datas";
import { formatarDataHora, formatarPreco, formatarTelefone, reaisParaCampo } from "@/lib/format";
import { TIPOS_MODELO } from "@/lib/modelos-mensagem";
import { listarSuites } from "@/lib/motor/catalogo";
import { METODOS_MANUAIS, pagamentosDaReserva } from "@/lib/motor/pagamentos";
import { buscarReserva } from "@/lib/motor/reservas";
import { METODO, STATUS_ESTADIA, STATUS_PAG_ITEM, STATUS_PAGAMENTO, STATUS_RESERVA } from "@/lib/rotulos";

export async function generateMetadata({ params }: PageProps<"/admin/reservas/[codigo]">) {
  return { title: `Reserva ${(await params).codigo}` };
}

const mascarar = (d: string | null) => (d ? `${"•".repeat(Math.max(0, d.length - 3))}${d.slice(-3)}` : "—");

export default async function DetalheReserva({ params }: PageProps<"/admin/reservas/[codigo]">) {
  const u = await exigirPermissao("reservas.ver");
  const { codigo } = await params;
  const db = await banco();
  const r = await buscarReserva(db, { codigo });
  if (!r) notFound();
  const pode = (p: Parameters<typeof u.permissoes.includes>[0]) => u.permissoes.includes(p);
  const [pagamentos, diarias, servicos, estornos, historico, notificacoes, suites] = await Promise.all([
    pagamentosDaReserva(db, r.id),
    todas<{ suite_id: number; noite: string; valor: number; regra: string }>(db, "SELECT suite_id, noite, valor, regra FROM reservas_diarias WHERE reserva_id = ? ORDER BY suite_id, noite", r.id),
    todas<{ nome: string; quantidade: number; total: number; tipo: string; criado_em: string }>(db, "SELECT nome, quantidade, total, tipo, criado_em FROM reservas_servicos WHERE reserva_id = ? ORDER BY id", r.id),
    todas<{ pagamento_id: number; valor: number; status: string; motivo: string; erro: string | null; criado_em: string }>(db, "SELECT pagamento_id, valor, status, motivo, erro, criado_em FROM estornos WHERE reserva_id = ? ORDER BY id", r.id),
    todas<{ em: string; ator_nome: string; acao: string; motivo: string | null }>(db, "SELECT em, ator_nome, acao, motivo FROM auditoria WHERE alvo = ? ORDER BY id DESC LIMIT 50", `reserva ${r.codigo}`),
    todas<{ tipo: string; status: string; criado_em: string; erro: string | null }>(db, "SELECT tipo, status, criado_em, erro FROM notificacoes WHERE reserva_id = ? ORDER BY id DESC LIMIT 30", r.id),
    listarSuites(db),
  ]);
  const saldo = r.total - r.valorPago;
  const ativa = r.statusReserva !== "cancelada" && r.statusReserva !== "expirada";
  const id = <input type="hidden" name="id" value={r.id} />;
  const c = r.condicoes as { horaCheckin?: string; horaCheckout?: string; politicas?: { titulo: string; versao: number }[]; alteracoes?: { em: string; por: string; motivo: string }[]; orcamento?: { descontos?: { nome: string; valor: number }[]; taxas?: { nome: string; valor: number }[] } };

  return (
    <div className="space-y-5">
      <Cabecalho titulo={`Reserva ${r.codigo}`} descricao={`${r.hospede.nome} · ${formatarDataLonga(r.checkin)} → ${formatarDataLonga(r.checkout)} · ${r.noites} noite(s)`}>
        <div className="flex flex-wrap gap-2">
          <Etiqueta cor={STATUS_RESERVA[r.statusReserva]?.[1]}>{STATUS_RESERVA[r.statusReserva]?.[0]}</Etiqueta>
          <Etiqueta cor={STATUS_PAGAMENTO[r.statusPagamento]?.[1]}>{STATUS_PAGAMENTO[r.statusPagamento]?.[0]}</Etiqueta>
          <Etiqueta cor={STATUS_ESTADIA[r.statusEstadia]?.[1]}>{STATUS_ESTADIA[r.statusEstadia]?.[0]}</Etiqueta>
          {r.tipo !== "normal" && <Etiqueta cor="roxo">{r.tipo === "cortesia" ? "Cortesia" : "Uso próprio"}</Etiqueta>}
        </div>
      </Cabecalho>
      {r.divergencia && (
        <Aviso tipo="erro">
          <strong>Divergência:</strong> {r.divergencia}
          {pode("financeiro.estornar") && (
            <FormAdmin acao={A.resolverDivergencia} botao="Marcar como resolvida" className="mt-2">{id}<input name="motivo" className="campo mt-2" placeholder="Como foi resolvida (estorno feito, troca de suíte…)" /></FormAdmin>
          )}
        </Aviso>
      )}
      {r.statusReserva === "pendente" && r.expiraEm && <Aviso tipo="alerta">Datas bloqueadas até {formatarDataHora(r.expiraEm)} aguardando pagamento. Depois disso a reserva expira e as noites são liberadas.</Aviso>}

      <div className="grid gap-5 xl:grid-cols-3">
        <Bloco titulo="Hospedagem" className="xl:col-span-2">
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <div><dt className="text-suave">Entrada</dt><dd className="font-semibold">{formatarDataCurta(r.checkin)} {c.horaCheckin ?? ""}</dd></div>
            <div><dt className="text-suave">Saída</dt><dd className="font-semibold">{formatarDataCurta(r.checkout)} {c.horaCheckout ?? ""}</dd></div>
            <div><dt className="text-suave">Hóspedes</dt><dd className="font-semibold">{r.adultos} adulto(s), {r.criancas} criança(s)</dd></div>
            <div><dt className="text-suave">Canal</dt><dd className="font-semibold">{r.canalId}{r.codigoExterno ? ` · ${r.codigoExterno}` : ""}</dd></div>
            <div><dt className="text-suave">Criada</dt><dd>{formatarDataHora(r.criadaEm)} por {r.criadaPor}</dd></div>
            {r.confirmadaEm && <div><dt className="text-suave">Confirmada</dt><dd>{formatarDataHora(r.confirmadaEm)}</dd></div>}
            {r.canceladaEm && <div className="sm:col-span-3"><dt className="text-suave">Cancelada</dt><dd>{formatarDataHora(r.canceladaEm)} por {r.canceladaPor}: {r.motivoCancelamento}</dd></div>}
          </dl>
          <table className="tabela mt-4 w-full text-sm">
            <thead><tr><th>Suíte</th><th>Hóspedes</th><th>Diárias</th><th className="text-right">Valor</th></tr></thead>
            <tbody>
              {r.unidades.map((x) => (
                <tr key={x.suiteId} className="border-t border-borda align-top">
                  <td className="px-3 py-2">{x.numero} · {x.nome}</td>
                  <td className="px-3 py-2">{x.adultos} + {x.criancas}</td>
                  <td className="px-3 py-2 text-xs text-suave">{diarias.filter((d) => d.suite_id === x.suiteId).map((d) => `${formatarDataCurta(d.noite)} ${formatarPreco(d.valor)} (${d.regra})`).join(" · ")}</td>
                  <td className="px-3 py-2 text-right">{formatarPreco(x.valor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {r.observacoesCliente && <p className="mt-3 text-sm"><strong>Observações do hóspede:</strong> {r.observacoesCliente}</p>}
        </Bloco>
        <Bloco titulo="Valores">
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between"><dt>Diárias</dt><dd>{formatarPreco(r.subtotal)}</dd></div>
            {(c.orcamento?.descontos ?? []).map((d) => <div key={d.nome} className="flex justify-between text-green-800"><dt>{d.nome}</dt><dd>− {formatarPreco(d.valor)}</dd></div>)}
            {r.descontos > 0 && !c.orcamento?.descontos?.length && <div className="flex justify-between"><dt>Descontos</dt><dd>− {formatarPreco(r.descontos)}</dd></div>}
            {r.taxas > 0 && <div className="flex justify-between"><dt>Taxas</dt><dd>{formatarPreco(r.taxas)}</dd></div>}
            {r.servicos > 0 && <div className="flex justify-between"><dt>Serviços/consumo</dt><dd>{formatarPreco(r.servicos)}</dd></div>}
            <div className="flex justify-between border-t border-borda pt-1.5 font-semibold"><dt>Total</dt><dd>{formatarPreco(r.total)}</dd></div>
            <div className="flex justify-between"><dt>Antecipado exigido</dt><dd>{formatarPreco(r.valorAntecipado)}</dd></div>
            <div className="flex justify-between"><dt>Pago (líquido)</dt><dd>{formatarPreco(r.valorPago)}</dd></div>
            <div className={`flex justify-between font-semibold ${saldo > 0 ? "text-red-800" : ""}`}><dt>Saldo</dt><dd>{formatarPreco(saldo)}</dd></div>
            {r.precoNegociadoMotivo && <p className="pt-2 text-xs text-suave">Preço negociado: {r.precoNegociadoMotivo}</p>}
            {r.cupomCodigo && <p className="text-xs text-suave">Cupom: {r.cupomCodigo}</p>}
          </dl>
          {servicos.length > 0 && <ul className="mt-3 border-t border-borda pt-2 text-xs text-suave">{servicos.map((s, i) => <li key={i}>{s.nome} × {s.quantidade}: {formatarPreco(s.total)} ({s.tipo})</li>)}</ul>}
        </Bloco>
      </div>

      <Bloco titulo="Hóspede responsável" acoes={<Link className="link text-sm" href={`/admin/hospedes/${r.hospedeId}`}>Ficha do hóspede</Link>}>
        <dl className="grid gap-3 text-sm sm:grid-cols-4">
          <div><dt className="text-suave">Nome</dt><dd>{r.hospede.nome}</dd></div>
          <div><dt className="text-suave">E-mail</dt><dd>{r.hospede.email ?? "—"}</dd></div>
          <div><dt className="text-suave">Telefone</dt><dd>{r.hospede.telefone ? formatarTelefone(r.hospede.telefone) : "—"}</dd></div>
          <div><dt className="text-suave">Documento</dt><dd>{r.hospede.documentoTipo?.toUpperCase()} {pode("hospedes.dados") ? (r.hospede.documento ?? "—") : mascarar(r.hospede.documento)}</dd></div>
        </dl>
      </Bloco>

      <Bloco titulo="Pagamentos">
        {pagamentos.length ? (
          <div className="overflow-x-auto">
            <table className="tabela w-full text-sm">
              <thead><tr><th>Referência</th><th>Forma</th><th>Status</th><th className="text-right">Valor</th><th className="text-right">Recebido</th><th className="text-right">Estornado</th><th>Data</th><th /></tr></thead>
              <tbody>
                {pagamentos.map((p) => (
                  <tr key={p.id} className="border-t border-borda align-top">
                    <td className="px-3 py-2 font-mono text-xs">{p.referencia}<span className="block text-suave">{p.provedor}{p.provedor_id ? ` · ${p.provedor_id}` : ""}</span></td>
                    <td className="px-3 py-2">{METODO[p.metodo] ?? p.metodo}{p.parcelas > 1 ? ` ${p.parcelas}x` : ""}</td>
                    <td className="px-3 py-2"><Etiqueta cor={STATUS_PAG_ITEM[p.status]?.[1]}>{STATUS_PAG_ITEM[p.status]?.[0] ?? p.status}</Etiqueta></td>
                    <td className="px-3 py-2 text-right">{formatarPreco(p.valor)}</td>
                    <td className="px-3 py-2 text-right">{formatarPreco(p.valor_recebido)}</td>
                    <td className="px-3 py-2 text-right">{formatarPreco(p.valor_estornado)}</td>
                    <td className="px-3 py-2 text-xs">{formatarDataHora(p.pago_em ?? p.criado_em)}{p.observacao ? <span className="block text-suave">{p.observacao}</span> : null}</td>
                    <td className="px-3 py-2">
                      {pode("financeiro.estornar") && ["aprovado", "estornado_parcial", "contestado"].includes(p.status) && (
                        <Expansivel resumo="Estornar">
                          <FormAdmin acao={A.estornar} botao="Estornar" perigo className="w-64 space-y-2">
                            <input type="hidden" name="pagamento_id" value={p.id} />
                            <Campo rotulo="Valor (R$)"><input name="valor" className="campo" defaultValue={reaisParaCampo(p.valor_recebido - p.valor_estornado)} /></Campo>
                            <Campo rotulo="Motivo"><input name="motivo" className="campo" /></Campo>
                          </FormAdmin>
                        </Expansivel>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {estornos.length > 0 && <ul className="mt-3 text-xs text-suave">{estornos.map((e, i) => <li key={i}>Estorno {formatarPreco(e.valor)} ({e.status}) em {formatarDataHora(e.criado_em)} — {e.motivo}{e.erro ? ` · erro: ${e.erro}` : ""}</li>)}</ul>}
          </div>
        ) : <p className="text-sm text-suave">Nenhum pagamento registrado.</p>}
        <div className="mt-4 flex flex-wrap gap-4">
          {pode("financeiro.registrar") && ativa && (
            <Expansivel resumo="+ Registrar pagamento manual">
              <FormAdmin acao={A.pagamentoManual} botao="Registrar" className="grid max-w-xl gap-3 sm:grid-cols-3">
                {id}
                <Campo rotulo="Forma"><select name="metodo" className="campo">{METODOS_MANUAIS.map((m) => <option key={m} value={m}>{METODO[m]}</option>)}</select></Campo>
                <Campo rotulo="Valor (R$)"><input name="valor" className="campo" defaultValue={reaisParaCampo(Math.max(0, saldo))} /></Campo>
                <Campo rotulo="Observação"><input name="observacao" className="campo" placeholder="Nº do comprovante…" /></Campo>
              </FormAdmin>
            </Expansivel>
          )}
          {pode("reservas.lancar") && ativa && saldo > 0 && (
            <FormAdmin acao={A.gerarLinkPagamento} botao="Gerar cobrança Pix online">{id}</FormAdmin>
          )}
        </div>
      </Bloco>

      {ativa && (
        <div className="grid gap-5 xl:grid-cols-2">
          {pode("recepcao") && r.statusReserva === "confirmada" && (
            <Bloco titulo="Recepção">
              {r.statusEstadia === "aguardando" && (
                <>
                  <FormAdmin acao={A.checkin} botao="Fazer check-in" className="space-y-3">
                    {id}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Campo rotulo="Hóspedes presentes"><input type="number" name="hospedes" defaultValue={r.adultos + r.criancas} className="campo" /></Campo>
                      <Interruptor nome="documento" rotulo="Documento conferido" />
                    </div>
                    <Campo rotulo="Observações"><input name="observacoes" className="campo" /></Campo>
                  </FormAdmin>
                  <div className="mt-4 border-t border-borda pt-3">
                    <Expansivel resumo="Registrar não comparecimento (no-show)">
                      <FormAdmin acao={A.naoCompareceu} botao="Registrar no-show" perigo>{id}<Interruptor nome="liberar" rotulo="Liberar as noites restantes para venda" marcado /></FormAdmin>
                    </Expansivel>
                  </div>
                </>
              )}
              {r.statusEstadia === "hospedado" && (
                <>
                  <FormAdmin acao={A.checkout} botao="Fazer check-out" className="space-y-3">
                    {id}
                    <Campo rotulo="Pendências / danos"><input name="pendencias" className="campo" /></Campo>
                    <Campo rotulo="Observações"><input name="observacoes" className="campo" /></Campo>
                  </FormAdmin>
                  <div className="mt-4 border-t border-borda pt-3">
                    <Expansivel resumo="+ Lançar consumo/serviço">
                      <FormAdmin acao={A.lancarConsumo} botao="Lançar" className="grid gap-3 sm:grid-cols-3">
                        {id}
                        <Campo rotulo="Descrição"><input name="nome" className="campo" /></Campo>
                        <Campo rotulo="Qtd."><input type="number" name="quantidade" defaultValue={1} min={1} className="campo" /></Campo>
                        <Campo rotulo="Preço unitário (R$)"><input name="preco" className="campo" /></Campo>
                      </FormAdmin>
                    </Expansivel>
                  </div>
                </>
              )}
              {r.statusEstadia === "finalizada" && <p className="text-sm text-suave">Estadia finalizada.</p>}
            </Bloco>
          )}
          {pode("reservas.lancar") && (
            <Bloco titulo="Gestão da reserva">
              <div className="space-y-3">
                {r.statusReserva !== "confirmada" && (
                  <Expansivel resumo="Confirmar sem pagamento online">
                    <FormAdmin acao={A.confirmarSemPagamento} botao="Confirmar reserva">{id}<Campo rotulo="Motivo"><input name="motivo" className="campo" placeholder="Pagamento no check-in combinado…" /></Campo><Interruptor nome="enviar_email" rotulo="Enviar voucher por e-mail" marcado /></FormAdmin>
                  </Expansivel>
                )}
                {r.statusEstadia !== "finalizada" && (
                  <Expansivel resumo="Alterar datas, trocar suíte ou estender">
                    <FormAdmin acao={A.alterarPeriodo} botao="Aplicar alteração" className="space-y-3">
                      {id}
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Campo rotulo="Nova entrada"><input type="date" name="checkin" defaultValue={r.checkin} className="campo" /></Campo>
                        <Campo rotulo="Nova saída"><input type="date" name="checkout" defaultValue={r.checkout} className="campo" /></Campo>
                      </div>
                      <fieldset><legend className="rotulo mb-1">Suítes</legend><div className="grid gap-1 sm:grid-cols-2">{suites.map((s) => <label key={s.id} className="flex gap-2 text-sm"><input type="checkbox" name="suite" value={s.id} defaultChecked={r.unidades.some((x) => x.suiteId === s.id)} /> {s.numero} · {s.nome}</label>)}</div></fieldset>
                      <Campo rotulo="Valor"><select name="valor" className="campo"><option value="manter">Manter o valor contratado</option><option value="recalcular">Recalcular pela tarifa atual</option></select></Campo>
                      {pode("reservas.preco") && <Campo rotulo="Ou novo total negociado (R$)"><input name="total_negociado" className="campo" /></Campo>}
                      <Campo rotulo="Motivo"><input name="motivo" className="campo" /></Campo>
                      <Interruptor nome="enviar_email" rotulo="Avisar o hóspede por e-mail" />
                    </FormAdmin>
                  </Expansivel>
                )}
                <Expansivel resumo="Reenviar e-mail">
                  <FormAdmin acao={A.reenviarEmail} botao="Enviar">{id}<select name="tipo" className="campo">{Object.entries(TIPOS_MODELO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></FormAdmin>
                </Expansivel>
                {pode("reservas.cancelar") && r.statusEstadia !== "hospedado" && r.statusEstadia !== "finalizada" && (
                  <Expansivel resumo="Cancelar reserva">
                    <FormAdmin acao={A.cancelar} botao="Cancelar reserva" perigo>{id}<Campo rotulo="Motivo"><input name="motivo" className="campo" /></Campo><Interruptor nome="enviar_email" rotulo="Enviar e-mail de cancelamento" /></FormAdmin>
                  </Expansivel>
                )}
              </div>
            </Bloco>
          )}
        </div>
      )}

      {pode("reservas.lancar") && (
        <Bloco titulo="Observações internas">
          <FormAdmin acao={A.salvarObservacoes}>{id}<textarea name="observacoes_internas" rows={4} className="campo" defaultValue={r.observacoesInternas} /></FormAdmin>
        </Bloco>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        <Bloco titulo="Histórico">
          <ul className="space-y-1 text-xs">
            {historico.map((h, i) => <li key={i}><span className="text-suave">{formatarDataHora(h.em)}</span> · {h.ator_nome} · {h.acao}{h.motivo ? ` — ${h.motivo}` : ""}</li>)}
            {(c.alteracoes ?? []).map((a, i) => <li key={`a${i}`}><span className="text-suave">{formatarDataHora(a.em)}</span> · {a.por} · alteração — {a.motivo}</li>)}
            {!historico.length && <li className="text-suave">Sem registros.</li>}
          </ul>
        </Bloco>
        <Bloco titulo="E-mails e condições aceitas">
          <ul className="space-y-1 text-xs">
            {notificacoes.map((n, i) => <li key={i}>{formatarDataHora(n.criado_em)} · {TIPOS_MODELO[n.tipo as keyof typeof TIPOS_MODELO] ?? n.tipo} · {n.status}{n.erro ? ` (${n.erro})` : ""}</li>)}
            {!notificacoes.length && <li className="text-suave">Nenhum e-mail.</li>}
          </ul>
          {c.politicas && c.politicas.length > 0 && <p className="mt-3 text-xs text-suave">Políticas aceitas: {c.politicas.map((p) => `${p.titulo} v${p.versao}`).join(", ")}</p>}
        </Bloco>
      </div>
    </div>
  );
}
