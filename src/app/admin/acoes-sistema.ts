"use server";

import { banco, obterConfigReservas, obterConfigSite } from "@/lib/db";
import { remetente } from "@/lib/email";
import { mesclarConfigReservas, type ConfigReservas } from "@/lib/hospedagem/config";
import type { Taxa } from "@/lib/hospedagem/tarifas";
import { corpoParaHtml, MODELOS_PADRAO, TIPOS_MODELO, variaveisInvalidas, type Modelo, type TipoModelo } from "@/lib/modelos-mensagem";
import { gravarConfigBruta, lerConfigBruta } from "@/lib/motor/bd";
import { lerReais } from "@/lib/format";
import { alterar, int, marcado, nomeDe, num, recusar, txt, type Estado } from "./base";

const hora = (v: string) => (v === "" ? null : /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : recusar(`Horário inválido: ${v}`));
const entre = (v: number, min: number, max: number, nome: string) => (v >= min && v <= max ? v : recusar(`${nome} deve estar entre ${min} e ${max}.`));

export async function salvarConfigReservas(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("configuracao", "config.reservas", async (ctx) => {
    const antes = await obterConfigReservas();
    const modelo = txt(fd, "modeloPagamento") as ConfigReservas["modeloPagamento"];
    if (!["integral", "sinal", "fixo", "manual"].includes(modelo)) recusar("Modelo de pagamento inválido.");
    const taxas: Taxa[] = fd.getAll("taxa_nome").map((n, i) => ({ nome: String(n).trim().slice(0, 60), tipo: String(fd.getAll("taxa_tipo")[i]) as Taxa["tipo"], valor: String(fd.getAll("taxa_tipo")[i]) === "percentual" ? Math.round(Number(String(fd.getAll("taxa_valor")[i]).replace(",", ".")) * 100) : lerReais(String(fd.getAll("taxa_valor")[i])) }))
      .filter((t) => t.nome && t.valor > 0);
    for (const t of taxas) if (!["reserva", "noite", "pessoa_noite", "percentual"].includes(t.tipo) || !Number.isFinite(t.valor)) recusar(`Taxa inválida: ${t.nome}`);
    const metodos = { pix: marcado(fd, "metodo_pix"), cartao: marcado(fd, "metodo_cartao"), boleto: marcado(fd, "metodo_boleto") };
    if (modelo !== "manual" && !metodos.pix && !metodos.cartao && !metodos.boleto) recusar("Ative ao menos uma forma de pagamento online ou use o modelo “manual”.");
    const parcelasMax = entre(int(fd, "parcelasMax", 1), 1, 12, "Parcelas");
    const automacoes: Record<string, boolean> = {};
    for (const k of Object.keys(antes.automacoes)) automacoes[k] = marcado(fd, `auto_${k}`);
    const novo = mesclarConfigReservas({
      ...antes,
      vendasAbertas: marcado(fd, "vendasAbertas"),
      horaCheckin: hora(txt(fd, "horaCheckin", 5)), horaCheckout: hora(txt(fd, "horaCheckout", 5)),
      antecedenciaMinHoras: entre(int(fd, "antecedenciaMinHoras", 4), 0, 720, "Antecedência"),
      janelaMaxDias: entre(int(fd, "janelaMaxDias", 365), 7, 730, "Janela de reservas"),
      maxSuitesPorReserva: entre(int(fd, "maxSuitesPorReserva", 3), 1, 10, "Suítes por reserva"),
      minutosBloqueioPix: entre(int(fd, "minutosBloqueioPix", 30), 10, 120, "Prazo do Pix"),
      minutosBloqueioCartao: entre(int(fd, "minutosBloqueioCartao", 30), 10, 120, "Prazo do cartão"),
      modeloPagamento: modelo,
      sinalBps: Math.round(entre(num(fd, "sinal") ?? 30, 1, 99, "Sinal (%)") * 100),
      valorFixo: lerReais(txt(fd, "valorFixo", 20)),
      saldoAte: txt(fd, "saldoAte") === "dias_antes" ? "dias_antes" : "checkin",
      saldoDiasAntes: entre(int(fd, "saldoDiasAntes"), 0, 60, "Dias antes"),
      politicaCriancas: { idadeGratuita: entre(int(fd, "idadeGratuita", 6), 0, 17, "Idade gratuita") },
      taxas, metodos, parcelasMax,
      parcelasSemJuros: entre(int(fd, "parcelasSemJuros", 1), 1, parcelasMax, "Parcelas sem juros"),
      jurosMensal: Math.round(entre(num(fd, "jurosMensal") ?? 0, 0, 10, "Juros mensais (%)") * 100),
      parcelaMinima: lerReais(txt(fd, "parcelaMinima", 20)) || 5000,
      limitePendentesPorPessoa: entre(int(fd, "limitePendentesPorPessoa", 3), 1, 10, "Pendentes por pessoa"),
      confirmarPagamentoTardio: marcado(fd, "confirmarPagamentoTardio"),
      cancelamentoOnline: marcado(fd, "cancelamentoOnline"),
      automacoes,
    });
    if (novo.modeloPagamento === "fixo" && !novo.valorFixo) recusar("Informe o valor fixo antecipado.");
    if (novo.vendasAbertas && (!novo.horaCheckin || !novo.horaCheckout)) recusar("Defina os horários de entrada e saída antes de abrir as vendas.");
    await gravarConfigBruta(await banco(), "reservas", novo, { id: ctx.usuario.id, nome: nomeDe(ctx.usuario) });
    ctx.antes = antes;
    ctx.depois = novo;
    return novo.vendasAbertas ? "Configurações salvas. Vendas pelo site ABERTAS." : "Configurações salvas. Vendas pelo site fechadas.";
  });
}

export async function salvarModelo(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("configuracao", "modelo.salvar", async (ctx) => {
    const tipo = txt(fd, "tipo") as TipoModelo;
    if (!(tipo in TIPOS_MODELO)) recusar("Modelo inválido.");
    const restaurar = fd.get("restaurar") === "1";
    const m: Modelo = restaurar ? MODELOS_PADRAO[tipo] : { assunto: txt(fd, "assunto", 200), corpo: txt(fd, "corpo", 8000) };
    if (!m.assunto || !m.corpo) recusar("Assunto e texto são obrigatórios.");
    const inval = [...variaveisInvalidas(m.assunto), ...variaveisInvalidas(m.corpo)];
    if (inval.length) recusar(`Variáveis desconhecidas: ${[...new Set(inval)].join(", ")}`);
    const db = await banco();
    const atuais = (await lerConfigBruta<Partial<Record<TipoModelo, Modelo>>>(db, "modelos_mensagem")) ?? {};
    if (restaurar) delete atuais[tipo];
    else atuais[tipo] = m;
    await gravarConfigBruta(db, "modelos_mensagem", atuais, { id: ctx.usuario.id, nome: nomeDe(ctx.usuario) });
    ctx.alvo = `modelo ${tipo}`;
    return restaurar ? "Modelo padrão restaurado." : "Modelo salvo.";
  });
}

export async function enviarEmailTeste(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("configuracao", "email.teste", async (ctx) => {
    const para = txt(fd, "para", 120) || ctx.usuario.email || "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(para)) recusar("Informe um e-mail válido.");
    const r = await remetente();
    if (!r.configurado) recusar("Envio de e-mail não configurado (RESEND_API_KEY / EMAIL_REMETENTE).");
    const site = await obterConfigSite();
    const texto = `Este é um e-mail de teste do painel ${site.nomeCurto}. Se você o recebeu, o envio está funcionando.`;
    await r.enviar({ para, assunto: `Teste de envio — ${site.nomeCurto}`, html: corpoParaHtml(texto, undefined, site.nomeCurto), texto });
    ctx.alvo = para;
    return `E-mail de teste enviado para ${para}.`;
  });
}

export async function rodarAutomacoes(_: Estado, _fd: FormData): Promise<Estado> {
  return alterar("configuracao", "automacoes.executar", async () => {
    const { executarAutomacoes } = await import("@/lib/automacoes");
    const r = await executarAutomacoes();
    const linhas = Object.entries(r).map(([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`);
    return linhas.length ? `Executado — ${linhas.join("; ").slice(0, 600)}` : "Nada a executar nesta janela (tarefas já executadas).";
  });
}
