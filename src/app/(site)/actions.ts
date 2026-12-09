"use server";

import { redirect } from "next/navigation";
import { concederAcesso, temAcesso } from "@/lib/acesso-reserva";
import { auditar } from "@/lib/auditoria";
import { dentroDoLimite, ipDaRequisicao } from "@/lib/auth";
import { cpfValido, limparCpf } from "@/lib/cpf";
import { politicasPublicadas } from "@/lib/dados-site";
import { banco, obterConfigReservas } from "@/lib/db";
import { ambiente } from "@/lib/env";
import { conferirPagamentos, iniciarPagamentoOnline, simularPagamento } from "@/lib/financeiro";
import { sha256 } from "@/lib/motor/bd";
import { cotar } from "@/lib/motor/cotacao";
import { buscarReserva, cancelarReserva, criarReserva } from "@/lib/motor/reservas";
import { notificar } from "@/lib/notificacoes";
import { emSegundoPlano, enviarEventoServidor, guardarRastreio } from "@/lib/meta";
import { lerUnidades } from "@/lib/pedido";

export type EstadoForm = { erro?: string; campos?: Record<string, string> };

const texto = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const emailValido = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

// Cria a reserva do site: recalcula tudo no servidor, bloqueia as noites atomicamente
// (por tempo limitado) e leva ao pagamento. Nunca confia em valores enviados pelo navegador.
export async function criarReservaSite(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const campos = Object.fromEntries(["nome", "email", "telefone", "documentoTipo", "documento", "nacionalidade", "observacoes", "cupom"].map((k) => [k, texto(fd, k, 1000)]));
  if (texto(fd, "site_url")) return { erro: "Não foi possível concluir.", campos }; // armadilha para robôs
  const ip = await ipDaRequisicao();
  const ipHash = (await sha256(`ip:${ip}`)).slice(0, 32);
  if (!(await dentroDoLimite(`reserva:${ipHash}`, 8, 60 * 60_000))) return { erro: "Muitas tentativas. Aguarde alguns minutos ou fale conosco.", campos };

  const cfg = await obterConfigReservas();
  if (!cfg.vendasAbertas) return { erro: "As reservas online ainda não estão abertas.", campos };
  const nome = texto(fd, "nome", 120);
  const email = texto(fd, "email", 160).toLowerCase();
  const telefone = texto(fd, "telefone", 30).replace(/[^\d+()\s-]/g, "");
  const documentoTipo = (["cpf", "passaporte", "rg", "outro"].includes(texto(fd, "documentoTipo")) ? texto(fd, "documentoTipo") : "cpf") as "cpf" | "passaporte" | "rg" | "outro";
  const documento = texto(fd, "documento", 40);
  if (nome.split(/\s+/).length < 2) return { erro: "Informe o nome completo do responsável pela reserva.", campos };
  if (!emailValido(email)) return { erro: "Informe um e-mail válido: o voucher e as instruções são enviados para ele.", campos };
  if (telefone.replace(/\D/g, "").length < 10) return { erro: "Informe um telefone/WhatsApp com DDD.", campos };
  if (documentoTipo === "cpf" && documento && !cpfValido(documento)) return { erro: "CPF inválido.", campos };
  if (fd.get("aceite") !== "on") return { erro: "É preciso aceitar as políticas e condições da hospedagem.", campos };

  const unidades = lerUnidades(fd.getAll("u").map(String));
  const db = await banco();
  const res = await cotar(db, {
    checkin: texto(fd, "checkin", 10), checkout: texto(fd, "checkout", 10), unidades, cupom: texto(fd, "cupom", 30) || null, email,
    servicos: fd.getAll("servico").map((x) => ({ id: Number(x), quantidade: Number(fd.get(`qtd_${x}`) ?? 1) })).filter((s) => Number.isInteger(s.id)),
    contexto: "site",
  });
  if (!res.ok) return { erro: res.erro.mensagem, campos };
  const precoVisto = Number(fd.get("total_visto"));
  if (Number.isFinite(precoVisto) && precoVisto !== res.cotacao.orcamento.total) {
    return { erro: "O valor foi atualizado desde que você abriu a página. Confira o novo resumo e confirme novamente.", campos };
  }
  const politicas = (await politicasPublicadas()).map((p) => ({ slug: p.slug, versao: p.versao, titulo: p.titulo, resumo: p.conteudo.slice(0, 600) }));
  const semAntecipado = res.cotacao.orcamento.antecipado <= 0;
  const r = await criarReserva(db, {
    cotacao: res.cotacao,
    hospede: { nome, email, telefone, whatsapp: telefone, documentoTipo: documento ? documentoTipo : null, documento: documento ? (documentoTipo === "cpf" ? limparCpf(documento) : documento) : null, nacionalidade: texto(fd, "nacionalidade", 60) || null },
    canal: "site",
    // Modelo "pagamento no local" (antecipado zero, escolhido pelo proprietário): reserva confirmada sem cobrança online.
    status: semAntecipado ? "confirmada" : "pendente",
    expiraEm: semAntecipado ? null : new Date(Date.now() + cfg.minutosBloqueioPix * 60_000).toISOString(),
    criadaPor: "site",
    observacoesCliente: texto(fd, "observacoes", 1000),
    ipHash,
    politicas,
  });
  if (!r.ok) return { erro: r.mensagem, campos };
  await concederAcesso(r.codigo);
  await auditar({ tipo: "cliente", nome }, "reserva.criada_site", r.codigo);
  // Meta: guarda fbp/fbc (com consentimento) e envia o InitiateCheckout também pelo servidor (mesmo event_id do navegador).
  if (await guardarRastreio(r.id).catch(() => false)) await emSegundoPlano(enviarEventoServidor("InitiateCheckout", r.id));
  await notificar(semAntecipado ? "confirmacao" : "reserva_criada", r.id).catch((e) => console.error("[site] notificação", e));
  redirect(semAntecipado ? `/reserva/${r.codigo}` : `/reserva/${r.codigo}/pagamento`);
}

async function exigirAcesso(codigo: string, token?: string | null) {
  const c = codigo.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
  if (!(await temAcesso(c, token))) throw new Error("Acesso negado.");
  return c;
}

export async function iniciarPagamento(codigo: string, metodo: "pix" | "cartao" | "boleto", parcelas: number, token?: string | null) {
  const c = await exigirAcesso(codigo, token);
  const ip = (await sha256(`ip:${await ipDaRequisicao()}`)).slice(0, 32);
  if (!(await dentroDoLimite(`cobranca:${ip}`, 20, 60 * 60_000))) return { ok: false as const, erro: "Muitas tentativas. Aguarde alguns minutos." };
  const r = await iniciarPagamentoOnline(c, metodo, Number(parcelas) || 1);
  if (!r.ok) return r;
  return { ok: true as const };
}

// Consulta periódica da página de pagamento. A cada chamada com `conferir`, lê o provedor (não confia no retorno do navegador).
export async function situacaoReserva(codigo: string, conferir: boolean, token?: string | null) {
  const c = await exigirAcesso(codigo, token);
  const db = await banco();
  let r = await buscarReserva(db, { codigo: c });
  if (!r) return null;
  if (conferir && r.statusReserva === "pendente") {
    await conferirPagamentos(r.id);
    r = (await buscarReserva(db, { codigo: c }))!;
  }
  return { reserva: r.statusReserva, pagamento: r.statusPagamento };
}

export async function simularPagamentoSite(codigo: string, token?: string | null) {
  if ((await ambiente()) === "producao") throw new Error("Simulação desabilitada em produção.");
  const c = await exigirAcesso(codigo, token);
  await simularPagamento(c);
}

// Hóspede pode desistir de uma reserva AINDA NÃO PAGA (libera as datas). Reservas pagas seguem a política de cancelamento, pela equipe.
export async function desistirReserva(codigo: string, token?: string | null) {
  const c = await exigirAcesso(codigo, token);
  const db = await banco();
  const r = await buscarReserva(db, { codigo: c });
  if (!r || r.statusReserva !== "pendente" || r.valorPago > 0) return { ok: false, erro: "Esta reserva não pode ser cancelada por aqui. Fale conosco." };
  await cancelarReserva(db, r.id, "hóspede (site)", "Desistência antes do pagamento");
  await auditar({ tipo: "cliente", nome: r.hospede.nome }, "reserva.desistencia", c);
  return { ok: true };
}

// "Minhas reservas": código + e-mail. Limite de tentativas por IP impede enumeração.
export async function consultarReserva(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const codigo = texto(fd, "codigo", 20).toUpperCase().replace(/[^A-Z0-9]/g, "");
  const email = texto(fd, "email", 160).toLowerCase();
  const campos = { codigo, email };
  const ip = (await sha256(`ip:${await ipDaRequisicao()}`)).slice(0, 32);
  if (!(await dentroDoLimite(`consulta:${ip}`, 10, 15 * 60_000))) return { erro: "Muitas tentativas. Aguarde 15 minutos.", campos };
  if (!codigo || !email) return { erro: "Informe o código da reserva e o e-mail usado na compra.", campos };
  const r = await buscarReserva(await banco(), { codigo });
  if (!r || (r.hospede.email ?? "").toLowerCase() !== email) return { erro: "Não encontramos uma reserva com esses dados. Confira o código (no e-mail de confirmação) e o e-mail.", campos };
  await concederAcesso(codigo);
  redirect(`/reserva/${codigo}`);
}
