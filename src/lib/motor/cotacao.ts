// Cotação e busca de disponibilidade. Recalcula tudo no servidor a partir do banco.

import type { ConfigReservas } from "../hospedagem/config.ts";
import { HORA_CHECKIN_FALLBACK } from "../hospedagem/config.ts";
import { diferencaDias, hojeNoFuso, somarDias } from "../hospedagem/datas.ts";
import { validarEstadia, validarOcupacao, validarPeriodo, type ErroRegra } from "../hospedagem/regras.ts";
import { calcularDiarias, montarOrcamento, type Diaria, type Orcamento, type ServicoEscolhido } from "../hospedagem/tarifas.ts";
import { agoraISO, todas, type BD } from "./bd.ts";
import {
  lerConfigReservas, listarSuites, regrasDesconto, restricoesNoPeriodo, tarifasManuais, temporadasNoPeriodo, validarCupom,
  type Cupom, type Suite,
} from "./catalogo.ts";
import { suitesLivres } from "./inventario.ts";

export type PedidoUnidade = { suiteId: number; adultos: number; idadesCriancas: number[] };

export type PedidoCotacao = {
  checkin: string;
  checkout: string;
  unidades: PedidoUnidade[];
  cupom?: string | null;
  servicos?: { id: number; quantidade: number }[];
  email?: string | null;
  contexto: "site" | "painel";
  ignorarReservaId?: number; // alteração de uma reserva existente: suas próprias noites não contam como conflito
  agora?: Date;
};

export type CotacaoUnidade = { suite: Suite; adultos: number; idadesCriancas: number[]; diarias: Diaria[]; subtotal: number };

export type Cotacao = {
  checkin: string;
  checkout: string;
  noites: number;
  unidades: CotacaoUnidade[];
  orcamento: Orcamento;
  cupom: Cupom | null;
  erroCupom: string | null;
  cfg: ConfigReservas;
};

export type ResultadoCotacao = { ok: true; cotacao: Cotacao } | { ok: false; erro: ErroRegra };

async function servicosEscolhidos(db: BD, pedidos: { id: number; quantidade: number }[] = [], contexto: "site" | "painel"): Promise<ServicoEscolhido[]> {
  if (!pedidos.length) return [];
  const ids = pedidos.map((p) => p.id);
  const rows = await todas(db, `SELECT * FROM servicos_adicionais WHERE ativo = 1 ${contexto === "site" ? "AND publico = 1" : ""} AND id IN (${ids.map(() => "?").join(",")})`, ...ids);
  return rows.map((r) => {
    const q = pedidos.find((p) => p.id === Number(r.id))!.quantidade;
    return {
      id: Number(r.id), nome: String(r.nome), preco: Number(r.preco), cobranca: r.cobranca as ServicoEscolhido["cobranca"],
      quantidade: Math.min(Math.max(1, Math.floor(q || 1)), Number(r.max_quantidade) || 1),
    };
  });
}

export async function cotar(db: BD, p: PedidoCotacao): Promise<ResultadoCotacao> {
  const cfg = await lerConfigReservas(db);
  const agora = p.agora ?? new Date();
  const painel = p.contexto === "painel";
  const erroPeriodo = validarPeriodo(p.checkin, p.checkout, { ...cfg, horaCheckin: cfg.horaCheckin ?? HORA_CHECKIN_FALLBACK }, agora, painel);
  if (erroPeriodo) return { ok: false, erro: erroPeriodo };
  if (!p.unidades.length) return { ok: false, erro: { codigo: "sem_unidade", mensagem: "Escolha ao menos uma acomodação." } };
  if (!painel && p.unidades.length > cfg.maxSuitesPorReserva) return { ok: false, erro: { codigo: "muitas_unidades", mensagem: `É possível reservar até ${cfg.maxSuitesPorReserva} acomodações por vez.` } };
  const ids = p.unidades.map((u) => u.suiteId);
  if (new Set(ids).size !== ids.length) return { ok: false, erro: { codigo: "duplicada", mensagem: "A mesma acomodação foi escolhida duas vezes." } };

  const suites = await listarSuites(db, { ids });
  const [temporadas, manuais, restricoes, regras] = await Promise.all([
    temporadasNoPeriodo(db, p.checkin, p.checkout),
    tarifasManuais(db, ids, p.checkin, p.checkout),
    restricoesNoPeriodo(db, p.checkin, p.checkout),
    regrasDesconto(db),
  ]);
  const unidades: CotacaoUnidade[] = [];
  for (const u of p.unidades) {
    const s = suites.find((x) => x.id === u.suiteId);
    if (!s) return { ok: false, erro: { codigo: "suite", mensagem: "Acomodação não encontrada." } };
    if (!s.vendavel || s.statusOperacional === "interditada") return { ok: false, erro: { codigo: "indisponivel", mensagem: `${s.nome} não está disponível para reservas.` } };
    if (!painel && (!s.publica || !s.reservaDireta)) return { ok: false, erro: { codigo: "indisponivel", mensagem: `${s.nome} não está disponível para reserva online.` } };
    const eOc = validarOcupacao(s, u.adultos, u.idadesCriancas.length);
    if (eOc) return { ok: false, erro: { ...eOc, mensagem: `${s.nome}: ${eOc.mensagem}` } };
    if (u.idadesCriancas.some((i) => !Number.isInteger(i) || i < 0 || i > 17)) return { ok: false, erro: { codigo: "idade", mensagem: "Informe a idade de cada criança (0 a 17 anos)." } };
    const eEst = validarEstadia(s, p.checkin, p.checkout, temporadas, restricoes, painel);
    if (eEst) return { ok: false, erro: eEst };
    const diarias = calcularDiarias({
      suite: s, checkin: p.checkin, checkout: p.checkout, adultos: u.adultos, idadesCriancas: u.idadesCriancas,
      temporadas, manuais: manuais.get(s.id) ?? {}, politicaCriancas: cfg.politicaCriancas,
    });
    unidades.push({ suite: s, adultos: u.adultos, idadesCriancas: u.idadesCriancas, diarias, subtotal: diarias.reduce((t, d) => t + d.valor, 0) });
  }

  const livres = await suitesLivres(db, ids, p.checkin, p.checkout, agoraISO(agora), p.ignorarReservaId);
  const ocupada = unidades.find((u) => !livres.includes(u.suite.id));
  if (ocupada) return { ok: false, erro: { codigo: "indisponivel", mensagem: `${ocupada.suite.nome} não está disponível em todo o período escolhido.` } };

  const hoje = hojeNoFuso(cfg.fuso, agora);
  const todasDiarias = unidades.flatMap((u) => u.diarias);
  const subtotal = todasDiarias.reduce((t, d) => t + d.valor, 0);
  let cupom: Cupom | null = null;
  let erroCupom: string | null = null;
  if (p.cupom?.trim()) {
    const v = await validarCupom(db, p.cupom, {
      hoje, checkin: p.checkin, checkout: p.checkout, noites: diferencaDias(p.checkin, p.checkout), subtotal,
      suites: unidades.map((u) => ({ id: u.suite.id, categoriaId: u.suite.categoriaId })), email: p.email,
    });
    if ("cupom" in v) cupom = v.cupom;
    else erroCupom = v.erro;
  }
  const pessoas = unidades.reduce((t, u) => t + u.adultos + u.idadesCriancas.length, 0);
  const orcamento = montarOrcamento({
    diarias: todasDiarias,
    pessoas,
    regras,
    diasAntecedencia: diferencaDias(hoje, p.checkin),
    cupom,
    taxas: cfg.taxas,
    servicos: await servicosEscolhidos(db, p.servicos, p.contexto),
    pagamento: { modelo: cfg.modeloPagamento, sinalBps: cfg.sinalBps, valorFixo: cfg.valorFixo },
  });
  orcamento.noites = diferencaDias(p.checkin, p.checkout);
  return { ok: true, cotacao: { checkin: p.checkin, checkout: p.checkout, noites: orcamento.noites, unidades, orcamento, cupom, erroCupom, cfg } };
}

export type ItemBusca = {
  suite: Suite;
  disponivel: boolean;
  motivo: string | null;
  total: number | null; // total das diárias para os hóspedes informados
  mediaNoite: number | null;
};

// Busca pública: todas as suítes publicadas, com disponibilidade e preço para o período e hóspedes.
export async function buscar(db: BD, q: { checkin: string; checkout: string; adultos: number; idadesCriancas: number[]; agora?: Date }) {
  const suites = await listarSuites(db, { publicas: true });
  const itens: ItemBusca[] = [];
  for (const s of suites) {
    const r = await cotar(db, { checkin: q.checkin, checkout: q.checkout, unidades: [{ suiteId: s.id, adultos: q.adultos, idadesCriancas: q.idadesCriancas }], contexto: "site", agora: q.agora });
    if (r.ok) {
      const total = r.cotacao.orcamento.subtotal;
      itens.push({ suite: s, disponivel: true, motivo: null, total, mediaNoite: Math.round(total / r.cotacao.noites) });
    } else {
      itens.push({ suite: s, disponivel: false, motivo: r.erro.mensagem, total: null, mediaNoite: null });
    }
  }
  return itens.sort((a, b) => Number(b.disponivel) - Number(a.disponivel) || a.suite.ordem - b.suite.ordem);
}

// Menor diária publicável de uma suíte nos próximos dias (para "a partir de"), sem inventar preço.
export async function precoAPartirDe(db: BD, suite: Suite, dias = 60, agora?: Date) {
  const cfg = await lerConfigReservas(db);
  const hoje = hojeNoFuso(cfg.fuso, agora);
  const fim = somarDias(hoje, dias);
  const [temporadas, manuais] = await Promise.all([temporadasNoPeriodo(db, hoje, fim), tarifasManuais(db, [suite.id], hoje, fim)]);
  const diarias = calcularDiarias({ suite, checkin: hoje, checkout: fim, adultos: 1, idadesCriancas: [], temporadas, manuais: manuais.get(suite.id) ?? {}, politicaCriancas: cfg.politicaCriancas });
  const valores = diarias.map((d) => d.valor).filter((v) => v > 0);
  return valores.length ? Math.min(...valores) : null;
}
