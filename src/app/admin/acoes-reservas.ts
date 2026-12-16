"use server";

import { redirect } from "next/navigation";
import { linkReserva } from "@/lib/acesso-reserva";
import { auditar } from "@/lib/auditoria";
import { exigirPermissao } from "@/lib/auth";
import { cpfValido, limparCpf } from "@/lib/cpf";
import { banco } from "@/lib/db";
import { estornarPagamento, iniciarPagamentoOnline, lancarPagamentoManual, processarEfeitos } from "@/lib/financeiro";
import { lerReais } from "@/lib/format";
import { agoraISO, executar, lote, uma } from "@/lib/motor/bd";
import { criarBloqueio, removerBloqueio, type TipoBloqueio } from "@/lib/motor/bloqueios";
import { cotar } from "@/lib/motor/cotacao";
import { aposMudancaPagamento, METODOS_MANUAIS, type Metodo } from "@/lib/motor/pagamentos";
import { alterarReserva, buscarReserva, cancelarReserva, confirmarReserva, criarReserva, marcarDivergencia, marcarNoShow, realizarCheckin, realizarCheckout, recalcularPagamento } from "@/lib/motor/reservas";
import { notificar } from "@/lib/notificacoes";
import { TIPOS_MODELO, type TipoModelo } from "@/lib/modelos-mensagem";
import { lerIdades } from "@/lib/pedido";
import { alterar, atorDe, int, marcado, nomeDe, PedeConfirmacao, recusar, txt, type Estado } from "./base";

async function reservaDoForm(fd: FormData) {
  const r = await buscarReserva(await banco(), { id: Number(fd.get("id")) });
  if (!r) recusar("Reserva não encontrada.");
  return r!;
}

function unidadesDoForm(fd: FormData) {
  const ids = fd.getAll("suite").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const adultos = Math.max(1, int(fd, "adultos", 2));
  const idades = lerIdades(txt(fd, "idades", 60));
  // Hóspedes distribuídos na 1ª unidade; demais unidades com 1 adulto (ajustável no detalhe).
  return ids.map((suiteId, i) => (i === 0 ? { suiteId, adultos, idadesCriancas: idades } : { suiteId, adultos: 1, idadesCriancas: [] }));
}

// Lançamento manual/externo (WhatsApp, telefone, balcão, Booking/Airbnb lançado à mão…).
export async function lancarReserva(_: Estado, fd: FormData): Promise<Estado> {
  let codigo = "";
  const res = await alterar("reservas.lancar", "reserva.lancar", async (ctx) => {
    const db = await banco();
    const unidades = unidadesDoForm(fd);
    if (!unidades.length) recusar("Escolha ao menos uma suíte.");
    const c = await cotar(db, { checkin: txt(fd, "checkin", 10), checkout: txt(fd, "checkout", 10), unidades, cupom: txt(fd, "cupom", 30) || null, contexto: "painel" });
    if (!c.ok) recusar(c.erro.mensagem);
    const cot = c.ok ? c.cotacao : null!;
    const status = (["confirmada", "pendente", "provisoria"].includes(txt(fd, "status")) ? txt(fd, "status") : "confirmada") as "confirmada" | "pendente" | "provisoria";
    const tipo = (["normal", "cortesia", "uso_proprio"].includes(txt(fd, "tipo")) ? txt(fd, "tipo") : "normal") as "normal" | "cortesia" | "uso_proprio";
    const horas = Math.min(24 * 14, Math.max(1, int(fd, "horas_prazo", 24)));
    const totalTxt = txt(fd, "total_negociado", 20);
    let negociado: { total: number; motivo: string } | null = null;
    if (totalTxt) {
      if (!ctx.usuario.permissoes.includes("reservas.preco")) recusar("Você não tem permissão para negociar preço.");
      const v = lerReais(totalTxt);
      if (!Number.isFinite(v) || v < 0) recusar("Valor negociado inválido.");
      negociado = { total: v, motivo: txt(fd, "motivo_preco", 300) };
      if (!negociado.motivo) recusar("Informe a justificativa do preço negociado.");
    }
    const docTipo = (txt(fd, "documento_tipo") || "cpf") as "cpf" | "passaporte" | "rg" | "outro";
    const doc = txt(fd, "documento", 40);
    if (doc && docTipo === "cpf" && !cpfValido(doc)) recusar("CPF inválido.");
    const hospedeId = Number(fd.get("hospede_id") || 0) || null;
    const nome = txt(fd, "nome", 120);
    if (!hospedeId && !nome) recusar("Informe o hóspede responsável.");
    const r = await criarReserva(db, {
      cotacao: cot,
      hospede: { id: hospedeId, nome, email: txt(fd, "email", 160).toLowerCase() || null, telefone: txt(fd, "telefone", 30) || null, whatsapp: txt(fd, "telefone", 30) || null, documentoTipo: doc ? docTipo : null, documento: doc ? (docTipo === "cpf" ? limparCpf(doc) : doc) : null },
      canal: txt(fd, "canal", 30) || "painel",
      tipo,
      status,
      expiraEm: status === "confirmada" ? null : new Date(Date.now() + horas * 3_600_000).toISOString(),
      criadaPor: nomeDe(ctx.usuario),
      observacoesCliente: txt(fd, "observacoes_cliente", 1000),
      observacoesInternas: txt(fd, "observacoes_internas", 2000),
      codigoExterno: txt(fd, "codigo_externo", 60) || null,
      totalNegociado: negociado,
      antecipadoNegociado: txt(fd, "antecipado", 20) ? lerReais(txt(fd, "antecipado", 20)) : null,
    });
    if (!r.ok) recusar(r.mensagem);
    if (r.ok) {
      codigo = r.codigo;
      ctx.alvo = `reserva ${r.codigo}`;
      ctx.depois = { checkin: cot.checkin, checkout: cot.checkout, unidades: unidades.map((u) => u.suiteId), status, tipo, canal: txt(fd, "canal"), negociado };
      if (marcado(fd, "enviar_email")) await notificar(status === "confirmada" ? "confirmacao" : "reserva_criada", r.id);
    }
    return "Reserva lançada.";
  });
  if (res.ok && codigo) redirect(`/admin/reservas/${codigo}`);
  return res;
}

export async function confirmarSemPagamento(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("reservas.lancar", "reserva.confirmar_manual", async (ctx) => {
    const r = await reservaDoForm(fd);
    const motivo = txt(fd, "motivo", 300);
    if (!motivo) recusar("Informe o motivo da confirmação sem pagamento (ex.: pagamento no local combinado).");
    const res = await confirmarReserva(await banco(), r.id);
    if (res === "sem_disponibilidade") recusar("As noites já foram ocupadas por outra reserva/bloqueio. Altere datas ou suíte.");
    if (res === "cancelada") recusar("A reserva foi cancelada.");
    ctx.alvo = `reserva ${r.codigo}`;
    ctx.motivo = motivo;
    if (res === "confirmada" && marcado(fd, "enviar_email")) await notificar("confirmacao", r.id);
    return res === "ja_confirmada" ? "A reserva já estava confirmada." : "Reserva confirmada.";
  });
}

export async function cancelar(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("reservas.cancelar", "reserva.cancelar", async (ctx) => {
    const r = await reservaDoForm(fd);
    const motivo = txt(fd, "motivo", 500);
    if (!motivo) recusar("Informe o motivo do cancelamento.");
    if (r.statusEstadia === "hospedado") recusar("Hóspede em estadia: faça o check-out (saída antecipada) em vez de cancelar.");
    if (r.valorPago > 0 && fd.get("confirmado") !== "1") throw new PedeConfirmacao(`Esta reserva tem ${(r.valorPago / 100).toFixed(2).replace(".", ",")} reais pagos. O cancelamento NÃO estorna automaticamente: aplique a política e faça o estorno na seção de pagamentos.`);
    await cancelarReserva(await banco(), r.id, nomeDe(ctx.usuario), motivo);
    ctx.alvo = `reserva ${r.codigo}`;
    ctx.motivo = motivo;
    ctx.antes = { status: r.statusReserva, pago: r.valorPago };
    if (marcado(fd, "enviar_email")) await notificar("cancelamento", r.id);
    return "Reserva cancelada e noites liberadas.";
  });
}

export async function alterarPeriodo(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("reservas.lancar", "reserva.alterar", async (ctx) => {
    const r = await reservaDoForm(fd);
    const db = await banco();
    const ids = fd.getAll("suite").map(Number).filter((n) => n > 0);
    const unidades = (ids.length ? ids : r.unidades.map((u) => u.suiteId)).map((suiteId, i) => {
      const atual = r.unidades.find((u) => u.suiteId === suiteId) ?? r.unidades[i] ?? r.unidades[0];
      const idades = ((r.condicoes.unidades as { suiteId: number; idadesCriancas: number[] }[] | undefined) ?? []).find((x) => x.suiteId === atual.suiteId)?.idadesCriancas ?? [];
      return { suiteId, adultos: atual.adultos, idadesCriancas: idades };
    });
    const c = await cotar(db, { checkin: txt(fd, "checkin", 10) || r.checkin, checkout: txt(fd, "checkout", 10) || r.checkout, unidades, contexto: "painel", ignorarReservaId: r.id });
    if (!c.ok) recusar(c.erro.mensagem);
    const motivo = txt(fd, "motivo", 300);
    if (!motivo) recusar("Informe o motivo da alteração.");
    const manter = txt(fd, "valor") !== "recalcular";
    const totalTxt = txt(fd, "total_negociado", 20);
    let negociado = null;
    if (totalTxt) {
      if (!ctx.usuario.permissoes.includes("reservas.preco")) recusar("Sem permissão para negociar preço.");
      negociado = { total: lerReais(totalTxt), motivo };
    }
    const res = await alterarReserva(db, r.id, { cotacao: c.ok ? c.cotacao : null!, manterValor: manter, totalNegociado: negociado, por: nomeDe(ctx.usuario), motivo });
    if (!res.ok) recusar(res.mensagem);
    ctx.alvo = `reserva ${r.codigo}`;
    ctx.antes = { checkin: r.checkin, checkout: r.checkout, suites: r.unidades.map((u) => u.suiteId), total: r.total };
    ctx.depois = { checkin: c.ok && c.cotacao.checkin, checkout: c.ok && c.cotacao.checkout, suites: unidades.map((u) => u.suiteId) };
    ctx.motivo = motivo;
    if (marcado(fd, "enviar_email")) await notificar("alteracao", r.id, agoraISO());
    return "Reserva alterada.";
  });
}

export async function checkin(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("recepcao", "reserva.checkin", async (ctx) => {
    const r = await reservaDoForm(fd);
    const res = await realizarCheckin(await banco(), r.id, { usuario: nomeDe(ctx.usuario), documentoConferido: marcado(fd, "documento"), hospedesConfirmados: int(fd, "hospedes", r.adultos + r.criancas), observacoes: txt(fd, "observacoes", 1000), ignorarStatusSuite: fd.get("confirmado") === "1" });
    if (!res.ok) {
      if (/não está pronta/.test(res.mensagem)) throw new PedeConfirmacao(res.mensagem);
      recusar(res.mensagem);
    }
    ctx.alvo = `reserva ${r.codigo}`;
    return ["Check-in realizado.", ...(res.ok ? res.avisos : [])].join(" ");
  });
}

export async function checkout(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("recepcao", "reserva.checkout", async (ctx) => {
    const r = await reservaDoForm(fd);
    if (r.valorPago < r.total && fd.get("confirmado") !== "1") throw new PedeConfirmacao(`Saldo pendente de ${((r.total - r.valorPago) / 100).toFixed(2).replace(".", ",")} reais. Registre o pagamento antes ou confirme a saída com pendência.`);
    const res = await realizarCheckout(await banco(), r.id, { usuario: nomeDe(ctx.usuario), pendencias: txt(fd, "pendencias", 1000), observacoes: txt(fd, "observacoes", 1000), criarLimpeza: true });
    if (!res.ok) recusar(res.mensagem);
    ctx.alvo = `reserva ${r.codigo}`;
    return "Check-out realizado. Suíte enviada para limpeza.";
  });
}

export async function naoCompareceu(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("recepcao", "reserva.no_show", async (ctx) => {
    const r = await reservaDoForm(fd);
    const res = await marcarNoShow(await banco(), r.id, nomeDe(ctx.usuario), marcado(fd, "liberar"));
    if (!res.ok) recusar(res.mensagem);
    ctx.alvo = `reserva ${r.codigo}`;
    return "Não comparecimento registrado.";
  });
}

export async function pagamentoManual(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("financeiro.registrar", "pagamento.manual", async (ctx) => {
    const r = await reservaDoForm(fd);
    const metodo = txt(fd, "metodo") as Metodo;
    const valor = lerReais(txt(fd, "valor", 20));
    if (!METODOS_MANUAIS.includes(metodo)) recusar("Forma de pagamento inválida.");
    if (!Number.isFinite(valor) || valor <= 0) recusar("Valor inválido.");
    if (valor > r.total - r.valorPago && fd.get("confirmado") !== "1") throw new PedeConfirmacao("O valor é maior que o saldo da reserva. Confirma o lançamento (ex.: consumo extra)?");
    const obs = txt(fd, "observacao", 300);
    await lancarPagamentoManual({ reservaId: r.id, codigo: r.codigo, metodo, valor, observacao: obs, por: nomeDe(ctx.usuario), finalidade: r.statusReserva === "confirmada" ? "saldo" : "antecipado" });
    ctx.alvo = `reserva ${r.codigo}`;
    ctx.depois = { metodo, valor, obs };
    return "Pagamento registrado.";
  });
}

export async function estornar(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("financeiro.estornar", "pagamento.estornar", async (ctx) => {
    const pagamentoId = Number(fd.get("pagamento_id"));
    const valor = lerReais(txt(fd, "valor", 20));
    const motivo = txt(fd, "motivo", 300);
    if (!motivo) recusar("Informe o motivo do estorno.");
    if (fd.get("confirmado") !== "1") throw new PedeConfirmacao(`Confirma o estorno de R$ ${(valor / 100).toFixed(2).replace(".", ",")}? Estornos online são enviados ao Mercado Pago e não podem ser desfeitos.`);
    const r = await estornarPagamento(pagamentoId, valor, motivo, nomeDe(ctx.usuario));
    if (!r.ok) recusar(r.mensagem);
    ctx.alvo = `pagamento ${pagamentoId}`;
    ctx.motivo = motivo;
    return "Estorno solicitado. O status é atualizado quando o provedor confirmar.";
  });
}

// Gera cobrança online (Pix) para o saldo/antecipado e devolve o link da página do hóspede.
export async function gerarLinkPagamento(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("reservas.lancar", "pagamento.link", async (ctx) => {
    const r = await reservaDoForm(fd);
    const res = await iniciarPagamentoOnline(r.codigo, "pix", 1);
    if (!res.ok) recusar(res.erro);
    ctx.alvo = `reserva ${r.codigo}`;
    const caminho = r.statusReserva === "pendente" ? "/pagamento" : "";
    return `Cobrança gerada. Envie ao hóspede: ${await linkReserva(r.codigo, caminho)}`;
  });
}

export async function resolverDivergencia(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("financeiro.estornar", "reserva.divergencia_resolvida", async (ctx) => {
    const r = await reservaDoForm(fd);
    const motivo = txt(fd, "motivo", 300);
    if (!motivo) recusar("Descreva como a divergência foi resolvida.");
    await marcarDivergencia(await banco(), r.id, null);
    await processarEfeitos(await aposMudancaPagamento(await banco(), r.id, null));
    ctx.alvo = `reserva ${r.codigo}`;
    ctx.motivo = motivo;
    return "Divergência marcada como resolvida.";
  });
}

export async function salvarObservacoes(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("reservas.lancar", "reserva.observacoes", async (ctx) => {
    const r = await reservaDoForm(fd);
    await executar(await banco(), "UPDATE reservas SET observacoes_internas = ?, atualizada_em = ? WHERE id = ?", txt(fd, "observacoes_internas", 4000), agoraISO(), r.id);
    ctx.alvo = `reserva ${r.codigo}`;
  });
}

// Consumo/serviço lançado durante a estadia: soma ao total da reserva.
export async function lancarConsumo(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("recepcao", "reserva.consumo", async (ctx) => {
    const r = await reservaDoForm(fd);
    const nome = txt(fd, "nome", 120);
    const qtd = Math.max(1, int(fd, "quantidade", 1));
    const unit = lerReais(txt(fd, "preco", 20));
    if (!nome || !Number.isFinite(unit) || unit <= 0) recusar("Informe descrição e valor.");
    const total = unit * qtd;
    const agora = agoraISO();
    await lote(await banco(), [
      ["INSERT INTO reservas_servicos (reserva_id, tipo, nome, quantidade, preco_unitario, total, registrado_por, criado_em) VALUES (?, 'consumo', ?, ?, ?, ?, ?, ?)", r.id, nome, qtd, unit, total, nomeDe(ctx.usuario), agora],
      ["UPDATE reservas SET servicos = servicos + ?, total = total + ?, atualizada_em = ? WHERE id = ?", total, total, agora, r.id],
    ]);
    await recalcularPagamento(await banco(), r.id);
    ctx.alvo = `reserva ${r.codigo}`;
    ctx.depois = { nome, qtd, unit };
    return "Consumo lançado.";
  });
}

export async function reenviarEmail(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("reservas.lancar", "reserva.email", async (ctx) => {
    const r = await reservaDoForm(fd);
    const tipo = txt(fd, "tipo") as TipoModelo;
    if (!(tipo in TIPOS_MODELO)) recusar("Modelo inválido.");
    const res = await notificar(tipo, r.id, `manual-${Date.now()}`);
    ctx.alvo = `reserva ${r.codigo}`;
    return `E-mail: ${res}.`;
  });
}

export async function salvarHospede(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("reservas.lancar", "hospede.salvar", async (ctx) => {
    const id = Number(fd.get("hospede_id"));
    const db = await banco();
    const antes = await uma(db, "SELECT nome, email, telefone, documento_tipo, preferencias, observacoes FROM hospedes WHERE id = ?", id);
    if (!antes) recusar("Hóspede não encontrado.");
    const docTipo = txt(fd, "documento_tipo") || null;
    const doc = txt(fd, "documento", 40);
    if (doc && docTipo === "cpf" && !cpfValido(doc)) recusar("CPF inválido.");
    const podeDoc = ctx.usuario.permissoes.includes("hospedes.dados");
    await executar(db, `UPDATE hospedes SET nome = ?, email = ?, telefone = ?, whatsapp = ?, nacionalidade = ?, preferencias = ?, observacoes = ?, consentimento_marketing = ?, atualizado_em = ? ${podeDoc ? ", documento_tipo = ?, documento = ?" : ""} WHERE id = ?`,
      txt(fd, "nome", 120), txt(fd, "email", 160).toLowerCase() || null, txt(fd, "telefone", 30) || null, txt(fd, "telefone", 30) || null, txt(fd, "nacionalidade", 60) || null,
      txt(fd, "preferencias", 1000), txt(fd, "observacoes", 2000), marcado(fd, "marketing") ? 1 : 0, agoraISO(),
      ...(podeDoc ? [doc ? docTipo : null, doc ? (docTipo === "cpf" ? limparCpf(doc) : doc) : null] : []), id);
    ctx.alvo = `hospede ${id}`;
    ctx.antes = antes;
  });
}

// LGPD: anonimiza dados pessoais mantendo o histórico financeiro/fiscal agregado.
export async function anonimizarHospede(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("hospedes.dados", "hospede.anonimizar", async (ctx) => {
    const id = Number(fd.get("hospede_id"));
    const db = await banco();
    const ativa = await uma(db, "SELECT 1 FROM reservas WHERE hospede_id = ? AND status_reserva IN ('pendente','confirmada') AND status_estadia IN ('aguardando','hospedado')", id);
    if (ativa) recusar("O hóspede tem reserva ativa. Anonimize após o encerramento.");
    if (fd.get("confirmado") !== "1") throw new PedeConfirmacao("A anonimização é irreversível: nome, contatos e documentos serão apagados. Confirmar?");
    const agora = agoraISO();
    await lote(db, [
      ["UPDATE hospedes SET nome = 'Hóspede anonimizado', email = NULL, telefone = NULL, whatsapp = NULL, documento = NULL, documento_tipo = NULL, nacionalidade = NULL, preferencias = '', observacoes = '', consentimento_marketing = 0, anonimizado_em = ?, atualizado_em = ? WHERE id = ?", agora, agora, id],
      ["UPDATE reservas_hospedes SET nome = 'Anonimizado', documento = NULL WHERE reserva_id IN (SELECT id FROM reservas WHERE hospede_id = ?)", id],
      ["UPDATE reservas SET observacoes_cliente = '', ip_hash = NULL WHERE hospede_id = ?", id],
    ]);
    ctx.alvo = `hospede ${id}`;
    ctx.motivo = txt(fd, "motivo", 300) || "Solicitação do titular (LGPD)";
    return "Dados anonimizados.";
  });
}

export async function novoBloqueio(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("reservas.lancar", "bloqueio.criar", async (ctx) => {
    const tipo = txt(fd, "tipo") as TipoBloqueio;
    if (!["manual", "manutencao", "interdicao", "uso_proprio"].includes(tipo)) recusar("Tipo inválido.");
    const suites = fd.getAll("suite").map(Number).filter((n) => n > 0);
    if (!suites.length) recusar("Escolha ao menos uma suíte.");
    const erros: string[] = [];
    for (const s of suites) {
      const r = await criarBloqueio(await banco(), { suiteId: s, inicio: txt(fd, "inicio", 10), fim: txt(fd, "fim", 10), tipo, motivo: txt(fd, "motivo", 300), por: nomeDe(ctx.usuario) });
      if (!r.ok) erros.push(`${r.mensagem}${r.conflitos.length ? " Conflitos: " + r.conflitos.slice(0, 5).map((c) => (c.codigo ? `reserva ${c.codigo}` : `bloqueio ${c.id}`) + ` (${c.noite})`).join(", ") : ""}`);
    }
    ctx.depois = { suites, inicio: txt(fd, "inicio"), fim: txt(fd, "fim"), tipo };
    if (erros.length) recusar(erros.join(" "));
    return "Bloqueio criado.";
  });
}

export async function excluirBloqueio(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("reservas.lancar", "bloqueio.remover", async (ctx) => {
    const id = Number(fd.get("id"));
    if (!(await removerBloqueio(await banco(), id))) recusar("Bloqueio não encontrado.");
    ctx.alvo = `bloqueio ${id}`;
    return "Bloqueio removido.";
  });
}

export async function abrirReserva(fd: FormData) {
  await exigirPermissao("reservas.ver");
  const c = String(fd.get("codigo") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  redirect(c ? `/admin/reservas/${c}` : "/admin/reservas");
}

export async function auditarVisualizacaoDocumento(reservaId: number) {
  const u = await exigirPermissao("hospedes.dados");
  await auditar(atorDe(u), "hospede.documento_visto", `reserva ${reservaId}`);
}
