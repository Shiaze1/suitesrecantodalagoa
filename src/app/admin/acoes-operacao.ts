"use server";

import { banco } from "@/lib/db";
import { agoraISO, executar, lote, uma } from "@/lib/motor/bd";
import { criarBloqueio, removerBloqueio } from "@/lib/motor/bloqueios";
import { alterar, int, nomeDe, recusar, txt, type Estado } from "./base";

const STATUS_SUITE = ["limpa", "aguardando_limpeza", "em_limpeza", "inspecao", "pronta", "manutencao", "interditada"];

export async function mudarStatusSuite(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("limpeza", "suite.status", async (ctx) => {
    const id = Number(fd.get("suite_id"));
    const status = txt(fd, "status");
    if (!STATUS_SUITE.includes(status)) recusar("Status inválido.");
    if ((status === "manutencao" || status === "interditada") && !ctx.usuario.permissoes.includes("manutencao") && !ctx.usuario.permissoes.includes("acomodacoes")) recusar("Somente manutenção/administração pode interditar a suíte.");
    const antes = await uma<{ status_operacional: string }>(await banco(), "SELECT status_operacional FROM suites WHERE id = ?", id);
    await executar(await banco(), "UPDATE suites SET status_operacional = ?, atualizado_em = ? WHERE id = ?", status, agoraISO(), id);
    ctx.alvo = `suite ${id}`;
    ctx.antes = antes;
    ctx.depois = { status };
    return "Status da suíte atualizado.";
  });
}

export async function atualizarTarefa(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("limpeza", "limpeza.tarefa", async (ctx) => {
    const id = Number(fd.get("id"));
    const acao = txt(fd, "acao");
    const db = await banco();
    const t = await uma<{ suite_id: number; status: string }>(db, "SELECT suite_id, status FROM tarefas_limpeza WHERE id = ?", id);
    if (!t) recusar("Tarefa não encontrada.");
    const agora = agoraISO();
    const obs = txt(fd, "observacoes", 1000);
    const passos: Record<string, [string, string | null]> = { iniciar: ["em_andamento", "em_limpeza"], inspecao: ["inspecao", "inspecao"], concluir: ["concluida", "pronta"], cancelar: ["cancelada", null] };
    const p = passos[acao];
    if (!p) recusar("Ação inválida.");
    await lote(db, [
      ["UPDATE tarefas_limpeza SET status = ?, responsavel_id = COALESCE(responsavel_id, ?), iniciada_em = CASE WHEN ? = 'em_andamento' THEN ? ELSE iniciada_em END, concluida_em = CASE WHEN ? = 'concluida' THEN ? ELSE concluida_em END, observacoes = CASE WHEN ? <> '' THEN ? ELSE observacoes END WHERE id = ?", p[0], ctx.usuario.id, p[0], agora, p[0], agora, obs, obs, id],
      ...(p[1] ? [["UPDATE suites SET status_operacional = ?, atualizado_em = ? WHERE id = ? AND status_operacional NOT IN ('manutencao','interditada')", p[1], agora, t!.suite_id] as [string, ...(string | number | null)[]]] : []),
    ]);
    ctx.alvo = `limpeza ${id}`;
    return "Tarefa atualizada.";
  });
}

export async function novaTarefa(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("limpeza", "limpeza.nova", async (ctx) => {
    const suite = Number(fd.get("suite_id"));
    if (!suite) recusar("Escolha a suíte.");
    await executar(await banco(), "INSERT INTO tarefas_limpeza (suite_id, tipo, prioridade, prazo, observacoes, criado_em) VALUES (?, ?, ?, ?, ?, ?)",
      suite, ["limpeza", "inspecao", "arrumacao"].includes(txt(fd, "tipo")) ? txt(fd, "tipo") : "limpeza", ["baixa", "normal", "alta", "urgente"].includes(txt(fd, "prioridade")) ? txt(fd, "prioridade") : "normal",
      txt(fd, "prazo", 10) || null, txt(fd, "observacoes", 1000), agoraISO());
    ctx.alvo = `suite ${suite}`;
    return "Tarefa criada.";
  });
}

// Manutenção: pode bloquear o período no inventário (impede vendas) e marcar a suíte.
export async function novaManutencao(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("manutencao", "manutencao.nova", async (ctx) => {
    const db = await banco();
    const suite = Number(fd.get("suite_id"));
    const titulo = txt(fd, "titulo", 160);
    if (!suite || !titulo) recusar("Informe suíte e título.");
    const inicio = txt(fd, "inicio", 10);
    const fim = txt(fd, "fim", 10);
    let bloqueioId: number | null = null;
    if (inicio && fim) {
      const b = await criarBloqueio(db, { suiteId: suite, inicio, fim, tipo: fd.get("interditar") === "on" ? "interdicao" : "manutencao", motivo: titulo, por: nomeDe(ctx.usuario) });
      if (!b.ok) recusar(`${b.mensagem} ${b.conflitos.slice(0, 5).map((c) => (c.codigo ? `Reserva ${c.codigo}` : `Bloqueio ${c.id}`) + ` em ${c.noite}`).join("; ")}`);
      if (b.ok) bloqueioId = b.id;
    }
    await executar(db, "INSERT INTO manutencoes (suite_id, titulo, descricao, prioridade, inicio, fim, bloqueio_id, criado_por, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      suite, titulo, txt(fd, "descricao", 2000), ["baixa", "normal", "alta", "urgente"].includes(txt(fd, "prioridade")) ? txt(fd, "prioridade") : "normal", inicio || null, fim || null, bloqueioId, nomeDe(ctx.usuario), agoraISO());
    if (fd.get("marcar_suite") === "on") await executar(db, "UPDATE suites SET status_operacional = ?, atualizado_em = ? WHERE id = ?", fd.get("interditar") === "on" ? "interditada" : "manutencao", agoraISO(), suite);
    ctx.alvo = `suite ${suite}`;
    ctx.depois = { titulo, inicio, fim, bloqueioId };
    return "Manutenção registrada.";
  });
}

export async function atualizarManutencao(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("manutencao", "manutencao.atualizar", async (ctx) => {
    const db = await banco();
    const id = Number(fd.get("id"));
    const m = await uma<{ suite_id: number; bloqueio_id: number | null }>(db, "SELECT suite_id, bloqueio_id FROM manutencoes WHERE id = ?", id);
    if (!m) recusar("Manutenção não encontrada.");
    const status = txt(fd, "status");
    if (!["aberta", "em_andamento", "concluida", "cancelada"].includes(status)) recusar("Status inválido.");
    const custoTxt = txt(fd, "custo", 20).replace(/\./g, "").replace(",", ".");
    const custo = custoTxt ? Math.round(Number(custoTxt) * 100) : null;
    await executar(db, "UPDATE manutencoes SET status = ?, custo = COALESCE(?, custo), concluida_em = CASE WHEN ? IN ('concluida','cancelada') THEN ? ELSE NULL END WHERE id = ?", status, custo, status, agoraISO(), id);
    if (status === "concluida" || status === "cancelada") {
      if (m!.bloqueio_id && fd.get("liberar") === "on") await removerBloqueio(db, m!.bloqueio_id);
      if (fd.get("liberar") === "on") await executar(db, "UPDATE suites SET status_operacional = 'aguardando_limpeza', atualizado_em = ? WHERE id = ? AND status_operacional IN ('manutencao','interditada')", agoraISO(), m!.suite_id);
    }
    ctx.alvo = `manutencao ${id}`;
    ctx.depois = { status, custo };
    return "Manutenção atualizada.";
  });
}

export async function salvarDespesa(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("financeiro.registrar", "despesa.salvar", async (ctx) => {
    const valorTxt = txt(fd, "valor", 20).replace(/\./g, "").replace(",", ".");
    const valor = Math.round(Number(valorTxt) * 100);
    if (!Number.isFinite(valor) || valor <= 0) recusar("Valor inválido.");
    const cat = txt(fd, "categoria");
    if (!["limpeza", "manutencao", "energia", "agua", "internet", "produtos", "servicos", "marketing", "comissoes", "outros"].includes(cat)) recusar("Categoria inválida.");
    const data = txt(fd, "data", 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) recusar("Data inválida.");
    await executar(await banco(), "INSERT INTO despesas (data, categoria, descricao, valor, suite_id, forma, criado_por, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      data, cat, txt(fd, "descricao", 300), valor, int(fd, "suite_id") || null, txt(fd, "forma", 40), nomeDe(ctx.usuario), agoraISO());
    ctx.depois = { data, cat, valor };
    return "Despesa registrada.";
  });
}

export async function cancelarDespesa(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("financeiro.registrar", "despesa.cancelar", async (ctx) => {
    const id = Number(fd.get("id"));
    await executar(await banco(), "UPDATE despesas SET cancelada_em = ? WHERE id = ? AND cancelada_em IS NULL", agoraISO(), id);
    ctx.alvo = `despesa ${id}`;
    return "Despesa cancelada.";
  });
}

export async function conciliarAgora(_: Estado, _fd: FormData): Promise<Estado> {
  return alterar("financeiro.estornar", "financeiro.conciliar", async () => {
    const { conciliar } = await import("@/lib/financeiro");
    const r = await conciliar(100);
    return r.length ? `Conciliação: ${r.slice(0, 8).join("; ")}${r.length > 8 ? "…" : ""}` : "Conciliação concluída: nada a atualizar.";
  });
}
