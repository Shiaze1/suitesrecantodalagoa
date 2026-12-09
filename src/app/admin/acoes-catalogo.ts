"use server";

import { sincronizarIcal } from "@/lib/automacoes";
import { banco } from "@/lib/db";
import { enderecoSiteObrigatorio } from "@/lib/env";
import { lerReais } from "@/lib/format";
import { dataValida, noitesDoPeriodo } from "@/lib/hospedagem/datas";
import { agoraISO, executar, gerarToken, lote, sha256, todas, uma, type Instrucao } from "@/lib/motor/bd";
import { normalizarCupom } from "@/lib/motor/catalogo";
import { urlIcalPermitida } from "@/lib/motor/ical";
import { alterar, int, marcado, nomeDe, recusar, txt, type Estado } from "./base";

const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
const reais = (fd: FormData, k: string, obrig = false) => {
  const t = txt(fd, k, 20);
  if (!t) return obrig ? recusar(`Informe ${k.replace(/_/g, " ")}.`) : 0;
  const v = lerReais(t);
  if (!Number.isFinite(v) || v < 0) recusar(`Valor inválido em ${k.replace(/_/g, " ")}.`);
  return v;
};
const hora = (fd: FormData, k: string) => {
  const h = txt(fd, k, 5);
  if (!h) return null;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(h)) recusar("Horário inválido (use HH:MM).");
  return h;
};

// ------------------------------------------------------------------ categorias e comodidades

export async function salvarCategoria(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("acomodacoes", "categoria.salvar", async (ctx) => {
    const id = Number(fd.get("id") || 0);
    const nome = txt(fd, "nome", 80);
    if (!nome) recusar("Informe o nome.");
    const agora = agoraISO();
    const db = await banco();
    if (id) await executar(db, "UPDATE categorias_suites SET nome = ?, descricao_curta = ?, descricao = ?, ordem = ?, ativo = ?, atualizado_em = ? WHERE id = ?", nome, txt(fd, "descricao_curta", 300), txt(fd, "descricao", 3000), int(fd, "ordem"), marcado(fd, "ativo") ? 1 : 0, agora, id);
    else await executar(db, "INSERT INTO categorias_suites (nome, slug, descricao_curta, descricao, ordem, ativo, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, 1, ?, ?)", nome, `${slug(nome)}-${Date.now().toString(36).slice(-4)}`, txt(fd, "descricao_curta", 300), txt(fd, "descricao", 3000), int(fd, "ordem"), agora, agora);
    ctx.alvo = `categoria ${nome}`;
  });
}

export async function salvarComodidade(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("acomodacoes", "comodidade.salvar", async (ctx) => {
    const id = Number(fd.get("id") || 0);
    const nome = txt(fd, "nome", 60);
    if (!nome) recusar("Informe o nome.");
    const db = await banco();
    const icone = txt(fd, "icone", 30) || "check";
    const grupo = txt(fd, "grupo") === "propriedade" ? "propriedade" : "suite";
    if (id) await executar(db, "UPDATE comodidades SET nome = ?, icone = ?, grupo = ?, ativo = ?, destaque_home = ?, ordem = ? WHERE id = ?", nome, icone, grupo, marcado(fd, "ativo") ? 1 : 0, marcado(fd, "destaque") ? 1 : 0, int(fd, "ordem"), id);
    else await executar(db, "INSERT INTO comodidades (chave, nome, icone, grupo, ativo, ordem) VALUES (?, ?, ?, ?, 1, ?)", `${slug(nome)}-${Date.now().toString(36).slice(-4)}`, nome, icone, grupo, int(fd, "ordem", 99));
    ctx.alvo = `comodidade ${nome}`;
  });
}

// ------------------------------------------------------------------ suítes

export async function salvarSuite(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("acomodacoes", "suite.salvar", async (ctx) => {
    const db = await banco();
    const id = Number(fd.get("id") || 0);
    const nome = txt(fd, "nome", 80);
    const numero = txt(fd, "numero", 10);
    const categoria = int(fd, "categoria_id");
    if (!nome || !numero) recusar("Informe número e nome da suíte.");
    if (!categoria) recusar("Escolha a categoria (cadastre uma em Categorias, se necessário).");
    const capacidade = int(fd, "capacidade_max", 2), adultos = int(fd, "adultos_max", 2), criancas = int(fd, "criancas_max", 0), inclusos = int(fd, "hospedes_inclusos", 2);
    if (capacidade < 1 || adultos < 1 || adultos > capacidade || criancas > capacidade || inclusos < 1 || inclusos > capacidade) recusar("Capacidades inconsistentes (adultos/crianças/inclusos não podem passar da capacidade máxima).");
    const noitesMin = Math.max(1, int(fd, "noites_min", 1)), noitesMax = Math.max(noitesMin, int(fd, "noites_max", 30));
    const precoBase = reais(fd, "preco_base");
    const area = txt(fd, "area_m2", 10) ? Number(txt(fd, "area_m2", 10).replace(",", ".")) : null;
    const v = {
      categoria_id: categoria, numero, nome, slug: txt(fd, "slug", 60) ? slug(txt(fd, "slug", 60)) : slug(nome), descricao_curta: txt(fd, "descricao_curta", 300), descricao: txt(fd, "descricao", 5000),
      capacidade_max: capacidade, adultos_max: adultos, criancas_max: criancas, hospedes_inclusos: inclusos, camas: txt(fd, "camas", 120), area_m2: area, banheiro: txt(fd, "banheiro", 120),
      acessibilidade: txt(fd, "acessibilidade", 300), regras: txt(fd, "regras", 3000), vista: txt(fd, "vista", 120), localizacao_interna: txt(fd, "localizacao_interna", 120),
      preco_base: precoBase, preco_hospede_adicional: reais(fd, "preco_hospede_adicional"), preco_crianca: reais(fd, "preco_crianca"), noites_min: noitesMin, noites_max: noitesMax,
      checkin_hora: hora(fd, "checkin_hora"), checkout_hora: hora(fd, "checkout_hora"), vendavel: marcado(fd, "vendavel") ? 1 : 0, publica: marcado(fd, "publica") ? 1 : 0,
      reserva_direta: marcado(fd, "reserva_direta") ? 1 : 0, destaque: marcado(fd, "destaque") ? 1 : 0, ordem: int(fd, "ordem"),
    };
    if (v.publica && precoBase === 0) recusar("Defina o preço base antes de publicar a suíte no site.");
    const agora = agoraISO();
    const cols = Object.keys(v);
    let suiteId = id;
    if (id) {
      ctx.antes = await uma(db, "SELECT * FROM suites WHERE id = ?", id);
      await executar(db, `UPDATE suites SET ${cols.map((c) => `${c} = ?`).join(", ")}, atualizado_em = ? WHERE id = ?`, ...(Object.values(v) as (string | number | null)[]), agora, id);
    } else {
      const r = await uma<{ id: number }>(db, `INSERT INTO suites (${cols.join(", ")}, criado_em, atualizado_em) VALUES (${cols.map(() => "?").join(", ")}, ?, ?) RETURNING id`, ...(Object.values(v) as (string | number | null)[]), agora, agora);
      suiteId = r!.id;
    }
    const instr: Instrucao[] = [["DELETE FROM tarifas_semana WHERE suite_id = ?", suiteId], ["DELETE FROM suites_comodidades WHERE suite_id = ?", suiteId]];
    for (let d = 0; d < 7; d++) {
      const t = txt(fd, `semana_${d}`, 20);
      if (t) {
        const p = lerReais(t);
        if (!Number.isFinite(p) || p < 0) recusar("Preço por dia da semana inválido.");
        instr.push(["INSERT INTO tarifas_semana (suite_id, dia_semana, preco) VALUES (?, ?, ?)", suiteId, d, p]);
      }
    }
    for (const c of fd.getAll("comodidade").map(Number).filter((n) => n > 0)) instr.push(["INSERT OR IGNORE INTO suites_comodidades (suite_id, comodidade_id) VALUES (?, ?)", suiteId, c]);
    await lote(db, instr);
    ctx.alvo = `suite ${numero}`;
    ctx.depois = v;
    return id ? "Suíte atualizada." : "Suíte criada.";
  });
}

// Suítes com histórico nunca são apagadas: arquivar tira do site e das vendas, mantendo reservas e relatórios.
export async function arquivarSuite(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("acomodacoes", "suite.arquivar", async (ctx) => {
    const db = await banco();
    const id = Number(fd.get("id"));
    const restaurar = fd.get("restaurar") === "1";
    if (!restaurar) {
      const futura = await uma(db, "SELECT 1 FROM ocupacao_noites WHERE suite_id = ? AND reserva_id IS NOT NULL AND noite >= date('now')", id);
      if (futura) recusar("Há reservas futuras nesta suíte. Transfira-as antes de arquivar.");
    }
    await executar(db, restaurar ? "UPDATE suites SET arquivada_em = NULL, atualizado_em = ? WHERE id = ?" : "UPDATE suites SET arquivada_em = ?, publica = 0, vendavel = 0, atualizado_em = ? WHERE id = ?", ...(restaurar ? [agoraISO(), id] : [agoraISO(), agoraISO(), id]));
    ctx.alvo = `suite ${id}`;
    return restaurar ? "Suíte restaurada (continua oculta até ser publicada)." : "Suíte arquivada.";
  });
}

export async function duplicarSuite(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("acomodacoes", "suite.duplicar", async (ctx) => {
    const db = await banco();
    const id = Number(fd.get("id"));
    const s = await uma<Record<string, string | number | null>>(db, "SELECT * FROM suites WHERE id = ?", id);
    if (!s) recusar("Suíte não encontrada.");
    const sufixo = Date.now().toString(36).slice(-4);
    const omit = new Set(["id", "criado_em", "atualizado_em", "arquivada_em", "capa_midia_id"]);
    const cols = Object.keys(s!).filter((c) => !omit.has(c));
    const vals = cols.map((c) => (c === "numero" ? `${s![c]}-copia-${sufixo}` : c === "slug" ? `${s![c]}-${sufixo}` : c === "nome" ? `${s![c]} (cópia)` : c === "publica" ? 0 : s![c]));
    const agora = agoraISO();
    const r = await uma<{ id: number }>(db, `INSERT INTO suites (${cols.join(", ")}, criado_em, atualizado_em) VALUES (${cols.map(() => "?").join(", ")}, ?, ?) RETURNING id`, ...vals, agora, agora);
    await lote(db, [
      ["INSERT INTO tarifas_semana (suite_id, dia_semana, preco) SELECT ?, dia_semana, preco FROM tarifas_semana WHERE suite_id = ?", r!.id, id],
      ["INSERT INTO suites_comodidades (suite_id, comodidade_id) SELECT ?, comodidade_id FROM suites_comodidades WHERE suite_id = ?", r!.id, id],
    ]);
    ctx.alvo = `suite ${id}`;
    return "Suíte duplicada (oculta do site). Ajuste número, nome e fotos.";
  });
}

export async function salvarFotosSuite(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("acomodacoes", "suite.fotos", async (ctx) => {
    const id = Number(fd.get("id"));
    const ids = txt(fd, "midias", 2000).split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 40);
    const capa = int(fd, "capa") || ids[0] || null;
    const db = await banco();
    if (ids.length) {
      const existentes = await todas<{ id: number }>(db, `SELECT id FROM midias WHERE id IN (${ids.map(() => "?").join(",")}) AND status = 'pronta'`, ...ids);
      if (existentes.length !== ids.length) recusar("Alguma mídia informada não existe.");
    }
    await lote(db, [
      ["DELETE FROM suites_midias WHERE suite_id = ?", id],
      ...ids.map((m, i): Instrucao => ["INSERT INTO suites_midias (suite_id, midia_id, ordem) VALUES (?, ?, ?)", id, m, i]),
      ["UPDATE suites SET capa_midia_id = ?, atualizado_em = ? WHERE id = ?", capa && ids.includes(capa) ? capa : ids[0] ?? null, agoraISO(), id],
    ]);
    ctx.alvo = `suite ${id}`;
    return "Fotos atualizadas.";
  });
}

// ------------------------------------------------------------------ tarifas

export async function salvarTemporada(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("tarifas", "temporada.salvar", async (ctx) => {
    const id = Number(fd.get("id") || 0);
    const nome = txt(fd, "nome", 80);
    const inicio = txt(fd, "inicio", 10), fim = txt(fd, "fim", 10);
    if (!nome || !dataValida(inicio) || !dataValida(fim) || fim <= inicio) recusar("Informe nome e período válido (a data final é exclusiva).");
    const tipo = txt(fd, "tipo");
    if (!["alta", "baixa", "feriado", "evento", "pacote", "especial"].includes(tipo)) recusar("Tipo inválido.");
    const modo = txt(fd, "modo") === "percentual" ? "percentual" : "fixo";
    const valor = modo === "fixo" ? reais(fd, "valor", true) : Math.round(Number(txt(fd, "valor", 10).replace(",", ".")) * 100);
    if (!Number.isFinite(valor)) recusar("Valor inválido.");
    if (modo === "percentual" && (valor < -9000 || valor > 50000)) recusar("Percentual fora do limite (−90% a +500%).");
    const v = [nome, tipo, inicio, fim, int(fd, "prioridade"), modo, valor, int(fd, "categoria_id") || null, int(fd, "suite_id") || null, int(fd, "noites_min") || null, int(fd, "noites_max") || null, txt(fd, "descricao", 1000), marcado(fd, "publica") ? 1 : 0, marcado(fd, "ativo") ? 1 : 0];
    const db = await banco();
    if (id) await executar(db, "UPDATE temporadas SET nome = ?, tipo = ?, inicio = ?, fim = ?, prioridade = ?, modo = ?, valor = ?, categoria_id = ?, suite_id = ?, noites_min = ?, noites_max = ?, descricao = ?, publica = ?, ativo = ? WHERE id = ?", ...v, id);
    else await executar(db, "INSERT INTO temporadas (nome, tipo, inicio, fim, prioridade, modo, valor, categoria_id, suite_id, noites_min, noites_max, descricao, publica, ativo, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", ...v, agoraISO());
    ctx.alvo = `temporada ${nome}`;
    ctx.depois = { nome, inicio, fim, modo, valor };
    return "Temporada salva. Reservas já feitas mantêm o preço contratado.";
  });
}

export async function tarifaManual(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("tarifas", "tarifa_diaria.salvar", async (ctx) => {
    const inicio = txt(fd, "inicio", 10), fim = txt(fd, "fim", 10);
    if (!dataValida(inicio) || !dataValida(fim) || fim <= inicio) recusar("Período inválido.");
    const noites = noitesDoPeriodo(inicio, fim);
    if (noites.length > 400) recusar("Período longo demais (máx. 400 noites).");
    const suites = fd.getAll("suite").map(Number).filter((n) => n > 0);
    if (!suites.length) recusar("Escolha as suítes.");
    const remover = fd.get("remover") === "1";
    const preco = remover ? 0 : reais(fd, "preco", true);
    const agora = agoraISO();
    const instr: Instrucao[] = [];
    for (const s of suites) for (const n of noites) instr.push(remover ? ["DELETE FROM tarifas_diarias WHERE suite_id = ? AND noite = ?", s, n] : ["INSERT INTO tarifas_diarias (suite_id, noite, preco, motivo, criado_por, criado_em) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (suite_id, noite) DO UPDATE SET preco = excluded.preco, motivo = excluded.motivo, criado_por = excluded.criado_por, criado_em = excluded.criado_em", s, n, preco, txt(fd, "motivo", 200), nomeDe(ctx.usuario), agora]);
    await lote(await banco(), instr);
    ctx.depois = { suites, inicio, fim, preco, remover };
    return remover ? "Tarifas manuais removidas." : `Tarifa manual aplicada a ${noites.length} noite(s).`;
  });
}

export async function salvarRestricao(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("tarifas", "restricao.salvar", async (ctx) => {
    const inicio = txt(fd, "inicio", 10), fim = txt(fd, "fim", 10) || txt(fd, "inicio", 10);
    if (!dataValida(inicio) || !dataValida(fim) || fim < inicio) recusar("Período inválido.");
    const datas = [...noitesDoPeriodo(inicio, fim), fim].filter((d, i, a) => a.indexOf(d) === i).slice(0, 400);
    const suite = int(fd, "suite_id") || null;
    const instr: Instrucao[] = datas.map((d) => ["INSERT INTO restricoes_datas (data, suite_id, fechado_venda, fechado_chegada, fechado_saida, noites_min, motivo) VALUES (?, ?, ?, ?, ?, ?, ?)", d, suite, marcado(fd, "fechado_venda") ? 1 : 0, marcado(fd, "fechado_chegada") ? 1 : 0, marcado(fd, "fechado_saida") ? 1 : 0, int(fd, "noites_min") || null, txt(fd, "motivo", 200)]);
    await lote(await banco(), instr);
    ctx.depois = { inicio, fim, suite };
    return "Restrição criada.";
  });
}

export async function removerRestricao(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("tarifas", "restricao.remover", async (ctx) => {
    await executar(await banco(), "DELETE FROM restricoes_datas WHERE id = ?", Number(fd.get("id")));
    ctx.alvo = `restricao ${fd.get("id")}`;
    return "Restrição removida.";
  });
}

export async function salvarRegraDesconto(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("tarifas", "desconto.salvar", async (ctx) => {
    const id = Number(fd.get("id") || 0);
    const tipo = txt(fd, "tipo");
    if (!["estadia_longa", "antecedencia", "ultima_hora"].includes(tipo)) recusar("Tipo inválido.");
    const bps = Math.round(Number(txt(fd, "percentual", 10).replace(",", ".")) * 100);
    if (!(bps >= 1 && bps <= 9000)) recusar("Percentual entre 0,01% e 90%.");
    const v = [txt(fd, "nome", 80) || tipo, tipo, int(fd, "parametro", 1), bps, marcado(fd, "acumulavel") ? 1 : 0, marcado(fd, "ativo") ? 1 : 0];
    const db = await banco();
    if (id) await executar(db, "UPDATE regras_desconto SET nome = ?, tipo = ?, parametro = ?, percentual_bps = ?, acumulavel = ?, ativo = ? WHERE id = ?", ...v, id);
    else await executar(db, "INSERT INTO regras_desconto (nome, tipo, parametro, percentual_bps, acumulavel, ativo, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?)", ...v, agoraISO());
    ctx.depois = v;
  });
}

// ------------------------------------------------------------------ comercial

export async function salvarCupom(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("comercial", "cupom.salvar", async (ctx) => {
    const codigo = normalizarCupom(txt(fd, "codigo", 30));
    if (codigo.length < 3) recusar("Código com ao menos 3 caracteres (letras, números, - e _).");
    const tipo = txt(fd, "tipo") === "fixo" ? "fixo" : "percentual";
    const valor = tipo === "fixo" ? reais(fd, "valor", true) : Math.round(Number(txt(fd, "valor", 10).replace(",", ".")) * 100);
    if (!(valor > 0) || (tipo === "percentual" && valor > 10000)) recusar("Valor do cupom inválido.");
    const d = (k: string) => (dataValida(txt(fd, k, 10)) ? txt(fd, k, 10) : null);
    const v = [tipo, valor, int(fd, "limite_usos") || null, int(fd, "limite_por_hospede") || null, d("compra_de"), d("compra_ate"), d("estadia_de"), d("estadia_ate"),
      JSON.stringify(fd.getAll("categoria").map(Number).filter((n) => n > 0)), JSON.stringify(fd.getAll("suite").map(Number).filter((n) => n > 0)), reais(fd, "valor_minimo"), Math.max(1, int(fd, "noites_min", 1)), marcado(fd, "acumulavel") ? 1 : 0, marcado(fd, "ativo") ? 1 : 0, txt(fd, "descricao", 300)];
    await executar(await banco(), `INSERT INTO cupons (codigo, tipo, valor, limite_usos, limite_por_hospede, compra_de, compra_ate, estadia_de, estadia_ate, categorias, suites, valor_minimo, noites_min, acumulavel, ativo, descricao, criado_em)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (codigo) DO UPDATE SET tipo = excluded.tipo, valor = excluded.valor, limite_usos = excluded.limite_usos, limite_por_hospede = excluded.limite_por_hospede,
      compra_de = excluded.compra_de, compra_ate = excluded.compra_ate, estadia_de = excluded.estadia_de, estadia_ate = excluded.estadia_ate, categorias = excluded.categorias, suites = excluded.suites,
      valor_minimo = excluded.valor_minimo, noites_min = excluded.noites_min, acumulavel = excluded.acumulavel, ativo = excluded.ativo, descricao = excluded.descricao`, codigo, ...v, agoraISO());
    ctx.alvo = `cupom ${codigo}`;
    ctx.depois = v;
    return "Cupom salvo.";
  });
}

export async function salvarServico(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("comercial", "servico.salvar", async (ctx) => {
    const id = Number(fd.get("id") || 0);
    const nome = txt(fd, "nome", 80);
    if (!nome) recusar("Informe o nome.");
    const cobranca = txt(fd, "cobranca");
    if (!["reserva", "pessoa", "diaria", "quantidade"].includes(cobranca)) recusar("Forma de cobrança inválida.");
    const v = [nome, txt(fd, "descricao", 500), reais(fd, "preco", true), cobranca, Math.max(1, int(fd, "max_quantidade", 1)), txt(fd, "regras", 500), marcado(fd, "publico") ? 1 : 0, marcado(fd, "ativo") ? 1 : 0, int(fd, "ordem")];
    const db = await banco();
    if (id) await executar(db, "UPDATE servicos_adicionais SET nome = ?, descricao = ?, preco = ?, cobranca = ?, max_quantidade = ?, regras = ?, publico = ?, ativo = ?, ordem = ? WHERE id = ?", ...v, id);
    else await executar(db, "INSERT INTO servicos_adicionais (nome, descricao, preco, cobranca, max_quantidade, regras, publico, ativo, ordem, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", ...v, agoraISO());
    ctx.alvo = `servico ${nome}`;
  });
}

export async function salvarCanal(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("comercial", "canal.salvar", async (ctx) => {
    const id = txt(fd, "id", 30);
    const url = txt(fd, "ical_url", 500);
    if (url && !urlIcalPermitida(url)) recusar("URL de iCal inválida: use https em domínio público.");
    const comissao = Math.round(Number(txt(fd, "comissao", 10).replace(",", ".") || "0") * 100);
    if (!(comissao >= 0 && comissao <= 5000)) recusar("Comissão entre 0% e 50%.");
    await executar(await banco(), "UPDATE canais_reserva SET comissao_bps = ?, ativo = ?, ical_url = ?, ical_suite_id = ? WHERE id = ?", comissao, marcado(fd, "ativo") ? 1 : 0, url || null, int(fd, "ical_suite_id") || null, id);
    ctx.alvo = `canal ${id}`;
  });
}

export async function sincronizarCanal(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("comercial", "canal.sincronizar", async (ctx) => {
    const id = txt(fd, "id", 30);
    const r = await sincronizarIcal(id);
    ctx.alvo = `canal ${id}`;
    return r[id] ?? "Canal sem URL de iCal.";
  });
}

export async function gerarLinkIcal(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("comercial", "ical.link", async (ctx) => {
    const suite = int(fd, "suite_id");
    if (!suite) recusar("Escolha a suíte.");
    const token = gerarToken(24);
    await executar(await banco(), "INSERT INTO links_ical (token_hash, suite_id, descricao, criado_em) VALUES (?, ?, ?, ?)", await sha256(token), suite, txt(fd, "descricao", 100), agoraISO());
    ctx.alvo = `suite ${suite}`;
    return `Link gerado (copie agora; ele não será exibido novamente): ${await enderecoSiteObrigatorio()}/api/ical/${token}.ics`;
  });
}

export async function revogarLinkIcal(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("comercial", "ical.revogar", async () => {
    await executar(await banco(), "UPDATE links_ical SET revogado_em = ? WHERE token_hash = ?", agoraISO(), txt(fd, "token_hash", 100));
    return "Link revogado.";
  });
}
