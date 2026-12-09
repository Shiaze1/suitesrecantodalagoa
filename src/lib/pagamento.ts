import "server-only";
import { ambiente, lerEnv, type Env } from "./env";

// Ponto único de integração com o provedor de pagamento (Mercado Pago), adaptado do projeto base.
// - Pix: cobrança direta (/v1/payments) com QR Code e copia-e-cola exibidos no site.
// - Cartão (com parcelamento) e boleto: Checkout Pro (/checkout/preferences) — os dados do cartão
//   nunca passam pelo site.
// - Toda cobrança leva external_reference = referência própria "SRL-{codigo}-{n}" e chave de
//   idempotência; nada é confirmado sem consultar o pagamento direto na API do provedor.
// - Em PRODUÇÃO, configuração ausente/inconsistente BLOQUEIA novas cobranças (nunca cai em modo simulado).

export class ErroPagamento extends Error {}
export class ErroConfiguracao extends ErroPagamento {}

export type DadosPagador = { nome: string; email: string | null; documento: string | null };

export type PedidoPix = { referencia: string; valor: number; descricao: string; pagador: DadosPagador; expiraEm: Date; notificacao?: string };
export type PedidoCheckout = { referencia: string; valor: number; descricao: string; pagador: DadosPagador; metodo: "cartao" | "boleto"; parcelas: number; expiraEm: Date; voltar: string; notificacao?: string };

export type CobrancaCriada = { id: string; pixCopiaECola?: string; url?: string; expiraEm?: string };

export type { DetalheCobranca } from "./pagamento-tipos";
import type { DetalheCobranca } from "./pagamento-tipos";

export type AvisoPagamento = { eventoId: string; evento: string; cobranca: DetalheCobranca };

export interface Provedor {
  id: "mercadopago" | "simulado";
  nome: string;
  simulado: boolean;
  credencialTeste: boolean;
  criarPix(p: PedidoPix): Promise<CobrancaCriada>;
  criarCheckout(p: PedidoCheckout): Promise<CobrancaCriada>;
  detalhar(id: string): Promise<DetalheCobranca | null>;
  buscarPorReferencia(referencia: string): Promise<DetalheCobranca | null>;
  lerAviso(req: Request): Promise<AvisoPagamento | "ignorar" | null>;
  descartar(id: string): Promise<void>;
  estornar(id: string, valor: number, chave: string): Promise<void>;
  diagnosticar(): Promise<{ ok: boolean; texto: string }[]>;
}

// ---------------------------------------------------------------- Simulado (somente dev/homologação)
// Nada é cobrado. A página de pagamento mostra o botão "Simular pagamento" (apenas fora de produção).
const simuladas = new Map<string, DetalheCobranca>();
export const SIMULADO_PREFIXO = "sim_";

function simulado(): Provedor {
  return {
    id: "simulado",
    nome: "Modo de teste (simulado)",
    simulado: true,
    credencialTeste: true,
    async criarPix(p) {
      const id = `${SIMULADO_PREFIXO}${p.referencia}`;
      return { id, pixCopiaECola: `00020126580014BR.GOV.BCB.PIX0136SIMULADO-${p.referencia}5204000053039865406${(p.valor / 100).toFixed(2)}5802BR5913RECANTO LAGOA6009SIMULADO62070503***6304TEST`, expiraEm: p.expiraEm.toISOString() };
    },
    async criarCheckout(p) {
      return { id: `${SIMULADO_PREFIXO}${p.referencia}`, url: `/pagamento/simulado?ref=${encodeURIComponent(p.referencia)}` };
    },
    async detalhar(id) {
      return simuladas.get(id) ?? null;
    },
    async buscarPorReferencia(ref) {
      return simuladas.get(`${SIMULADO_PREFIXO}${ref}`) ?? null;
    },
    async lerAviso() {
      return null;
    },
    async descartar() {},
    async estornar(id, valor) {
      const d = simuladas.get(id);
      if (d) {
        d.estornos.push({ valor, concluido: true });
        if (d.estornos.reduce((t, e) => t + e.valor, 0) >= d.valor) d.devolvidaTotal = true;
      }
    },
    async diagnosticar() {
      return [{ ok: false, texto: "Modo simulado: nenhum pagamento real é processado. Configure o Mercado Pago antes de abrir as vendas." }];
    },
  };
}

// Usado pelo botão "Simular pagamento" (bloqueado em produção pela camada que o chama).
export function simularAprovacao(referencia: string, valor: number) {
  const id = `${SIMULADO_PREFIXO}${referencia}`;
  const d: DetalheCobranca = { id, status: "approved", referencia, pago: true, valor, moeda: "BRL", contaId: null, devolvidaTotal: false, contestacao: false, estornos: [], taxa: 0, parcelas: 1, recusado: false };
  simuladas.set(id, d);
  return d;
}

// ---------------------------------------------------------------- Mercado Pago

type PagamentoMP = {
  id: number;
  status: string; // pending, approved, authorized, in_process, in_mediation, rejected, cancelled, refunded, charged_back
  status_detail?: string;
  payment_method_id?: string;
  payment_type_id?: string;
  transaction_amount?: number;
  currency_id?: string;
  collector_id?: number;
  external_reference?: string | null;
  installments?: number;
  refunds?: { amount?: number; status?: string }[] | null;
  fee_details?: { amount?: number }[];
  point_of_interaction?: { transaction_data?: { qr_code?: string } };
  date_of_expiration?: string;
};
type PreferenciaMP = { id: string; init_point: string; sandbox_init_point?: string };

const MP_PAGO = new Set(["approved", "refunded", "charged_back", "in_mediation"]);
const MP_RECUSADO = new Set(["rejected", "cancelled"]);
const centavos = (v?: number) => Math.round((v ?? 0) * 100);
const horaMP = (d: Date) => new Date(d.getTime() - 3 * 3600_000).toISOString().replace("Z", "-03:00");

function igualConstante(a: string, b: string) {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let dif = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) dif |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return dif === 0;
}

async function hmacHex(segredo: string, texto: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(texto)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function mercadoPago(env: Env): Provedor {
  const token = env.MERCADOPAGO_ACCESS_TOKEN!.trim().replace(/^["']|["']$/g, "").replace(/^Bearer\s+/i, "");
  const teste = token.startsWith("TEST-");
  const base = (env.MERCADOPAGO_API_URL || "https://api.mercadopago.com").replace(/\/$/, "");
  const segredo = env.MERCADOPAGO_WEBHOOK_SECRET?.trim();

  async function api<T>(caminho: string, init?: { method?: string; body?: unknown; chave?: string }): Promise<T> {
    let res: Response;
    try {
      res = await fetch(base + caminho, {
        method: init?.method ?? "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "User-Agent": "suites-recanto-da-lagoa",
          ...(init?.method && init.method !== "GET" ? { "X-Idempotency-Key": init.chave ?? crypto.randomUUID() } : {}),
        },
        body: init?.body === undefined ? undefined : JSON.stringify(init.body),
      });
    } catch (e) {
      throw new ErroPagamento(`Falha de comunicação com o Mercado Pago: ${e instanceof Error ? e.message : e}`);
    }
    const dados = (await res.json().catch(() => ({}))) as T & { message?: string; cause?: { description?: string }[] };
    if (!res.ok) {
      const motivo = dados.cause?.map((c) => c.description).filter(Boolean).join("; ") || dados.message || `HTTP ${res.status}`;
      throw new ErroPagamento(`Mercado Pago ${init?.method ?? "GET"} ${caminho}: ${motivo}`);
    }
    return dados;
  }

  const detalheDe = (c: PagamentoMP): DetalheCobranca => ({
    id: String(c.id),
    status: c.status_detail && c.status_detail !== c.status ? `${c.status} (${c.status_detail})` : c.status,
    referencia: c.external_reference ?? null,
    pago: MP_PAGO.has(c.status),
    valor: centavos(c.transaction_amount),
    moeda: c.currency_id ?? "BRL",
    contaId: c.collector_id != null ? String(c.collector_id) : null,
    devolvidaTotal: c.status === "refunded",
    contestacao: c.status === "charged_back" || c.status === "in_mediation",
    estornos: Array.isArray(c.refunds) ? c.refunds.map((x) => ({ valor: centavos(x.amount), concluido: x.status === "approved" })) : [],
    taxa: Array.isArray(c.fee_details) ? c.fee_details.reduce((t, f) => t + centavos(f.amount), 0) : null,
    parcelas: c.installments ?? 1,
    recusado: MP_RECUSADO.has(c.status),
  });

  async function buscarPorReferencia(ref: string) {
    const r = await api<{ results: PagamentoMP[] }>(`/v1/payments/search?external_reference=${encodeURIComponent(ref)}&sort=date_created&criteria=desc&limit=30`);
    const lista = r.results ?? [];
    const escolhido = lista.find((x) => MP_PAGO.has(x.status)) ?? lista.find((x) => x.status === "pending" || x.status === "in_process") ?? lista[0];
    return escolhido ? detalheDe(escolhido) : null;
  }

  const ePref = (id: string) => id.startsWith("pref:");

  return {
    id: "mercadopago",
    nome: teste ? "Mercado Pago (credenciais de teste)" : "Mercado Pago",
    simulado: false,
    credencialTeste: teste,

    async criarPix(p) {
      if (!p.pagador.email) throw new ErroPagamento("O Mercado Pago exige o e-mail do pagador para gerar o Pix.");
      const [nome, ...sobrenome] = p.pagador.nome.trim().split(/\s+/);
      // O Pix do Mercado Pago vale no mínimo 30 minutos.
      const expira = new Date(Math.max(p.expiraEm.getTime(), Date.now() + 31 * 60_000));
      const doc = p.pagador.documento?.replace(/\D/g, "");
      const novo = await api<PagamentoMP>("/v1/payments", {
        method: "POST",
        chave: `pix-${p.referencia}`,
        body: {
          transaction_amount: p.valor / 100,
          description: p.descricao.slice(0, 250),
          payment_method_id: "pix",
          external_reference: p.referencia,
          date_of_expiration: horaMP(expira),
          ...(p.notificacao ? { notification_url: p.notificacao } : {}),
          payer: { email: p.pagador.email, first_name: nome, last_name: sobrenome.join(" ") || undefined, ...(doc && doc.length === 11 ? { identification: { type: "CPF", number: doc } } : {}) },
        },
      });
      const qr = novo.point_of_interaction?.transaction_data?.qr_code;
      if (!qr) throw new ErroPagamento("O Mercado Pago não devolveu o código Pix. Confira se a conta tem chave Pix cadastrada.");
      return { id: String(novo.id), pixCopiaECola: qr, expiraEm: expira.toISOString() };
    },

    async criarCheckout(p) {
      const [nome, ...sobrenome] = p.pagador.nome.trim().split(/\s+/);
      const excluidos = p.metodo === "cartao" ? ["ticket", "bank_transfer", "atm"] : ["credit_card", "debit_card", "prepaid_card", "bank_transfer"];
      const https = /^https:\/\//.test(p.voltar);
      const nova = await api<PreferenciaMP>("/checkout/preferences", {
        method: "POST",
        chave: `pref-${p.referencia}`,
        body: {
          items: [{ id: p.referencia, title: p.descricao.slice(0, 250), quantity: 1, currency_id: "BRL", unit_price: p.valor / 100 }],
          external_reference: p.referencia,
          payer: { name: nome, surname: sobrenome.join(" ") || undefined, email: p.pagador.email || undefined },
          payment_methods: { excluded_payment_types: excluidos.map((id) => ({ id })), installments: p.metodo === "cartao" ? Math.max(1, p.parcelas) : 1 },
          back_urls: { success: p.voltar, pending: p.voltar, failure: p.voltar },
          ...(https ? { auto_return: "approved" } : {}),
          ...(p.notificacao ? { notification_url: p.notificacao } : {}),
          expires: true,
          expiration_date_to: horaMP(p.expiraEm),
          date_of_expiration: horaMP(p.expiraEm),
          statement_descriptor: "RECANTODALAGOA",
        },
      });
      return { id: `pref:${nova.id}`, url: teste && nova.sandbox_init_point ? nova.sandbox_init_point : nova.init_point };
    },

    async detalhar(id) {
      if (ePref(id)) return null; // preferência sem pagamento: use buscarPorReferencia
      try {
        return detalheDe(await api<PagamentoMP>(`/v1/payments/${encodeURIComponent(id)}`));
      } catch (e) {
        if (e instanceof ErroPagamento && /not found|404/i.test(e.message)) return null;
        throw e;
      }
    },

    buscarPorReferencia,

    async lerAviso(req) {
      const url = new URL(req.url);
      const corpo = (await req.json().catch(() => null)) as { id?: number | string; type?: string; action?: string; topic?: string; data?: { id?: string | number } } | null;
      const tipo = corpo?.type ?? corpo?.topic ?? url.searchParams.get("type") ?? url.searchParams.get("topic");
      const dataId = String(url.searchParams.get("data.id") ?? corpo?.data?.id ?? url.searchParams.get("id") ?? "");
      const assinatura = req.headers.get("x-signature");
      if (segredo) {
        // Com segredo configurado, aviso sem assinatura válida é recusado.
        if (!assinatura) return null;
        const partes = Object.fromEntries(assinatura.split(",").map((p) => p.trim().split("=", 2) as [string, string]));
        const pedido = req.headers.get("x-request-id");
        if (!partes.ts || !partes.v1) return null;
        const idAssinado = url.searchParams.get("data.id") ?? dataId;
        const manifesto = `${idAssinado ? `id:${/^[a-z0-9]+$/i.test(idAssinado) ? idAssinado.toLowerCase() : idAssinado};` : ""}${pedido ? `request-id:${pedido};` : ""}ts:${partes.ts};`;
        if (!igualConstante(await hmacHex(segredo, manifesto), partes.v1)) return null;
      }
      if (tipo !== "payment" || !/^\d+$/.test(dataId)) return "ignorar";
      // Nunca confia no conteúdo do aviso: consulta o pagamento como está agora no Mercado Pago.
      const cobranca = await this.detalhar(dataId);
      if (!cobranca) return "ignorar";
      return { eventoId: `mp:${corpo?.id ?? dataId}:${cobranca.status}:${cobranca.estornos.length}`, evento: corpo?.action ?? "payment", cobranca };
    },

    async descartar(id) {
      if (ePref(id)) {
        await api(`/checkout/preferences/${encodeURIComponent(id.slice(5))}`, { method: "PUT", body: { expires: true, expiration_date_to: horaMP(new Date()) } });
      } else {
        await api(`/v1/payments/${encodeURIComponent(id)}`, { method: "PUT", body: { status: "cancelled" } });
      }
    },

    async estornar(id, valor, chave) {
      const c = await api<PagamentoMP>(`/v1/payments/${encodeURIComponent(id)}`);
      if (!MP_PAGO.has(c.status)) throw new ErroPagamento("Não há pagamento aprovado no Mercado Pago para devolver.");
      const total = centavos(c.transaction_amount);
      const ja = (c.refunds ?? []).reduce((t, x) => t + centavos(x.amount), 0);
      if (valor > total - ja) throw new ErroPagamento("Valor do estorno maior que o saldo estornável do pagamento.");
      await api(`/v1/payments/${c.id}/refunds`, { method: "POST", chave, body: ja === 0 && valor >= total ? {} : { amount: valor / 100 } });
    },

    async diagnosticar() {
      const itens: { ok: boolean; texto: string }[] = [];
      if (!/^(APP_USR|TEST)-/.test(token)) itens.push({ ok: false, texto: "O Access Token não tem o formato esperado: deve começar com APP_USR- (produção) ou TEST- (teste)." });
      try {
        const eu = await api<{ id: number; nickname?: string }>("/users/me");
        itens.push({ ok: true, texto: `Access Token aceito (${teste ? "credenciais de teste" : "conta real"}, conta ${eu.nickname ?? eu.id}).` });
        if (env.MERCADOPAGO_CONTA_ID && String(eu.id) !== env.MERCADOPAGO_CONTA_ID.trim()) itens.push({ ok: false, texto: `MERCADOPAGO_CONTA_ID (${env.MERCADOPAGO_CONTA_ID}) não corresponde à conta do token (${eu.id}).` });
        if (!env.MERCADOPAGO_CONTA_ID) itens.push({ ok: false, texto: `Defina MERCADOPAGO_CONTA_ID=${eu.id} para validar a conta recebedora em cada pagamento.` });
      } catch (e) {
        itens.push({ ok: false, texto: `O Mercado Pago recusou o Access Token: ${e instanceof Error ? e.message : e}` });
      }
      itens.push(segredo ? { ok: true, texto: "Assinatura secreta do webhook configurada." } : { ok: false, texto: "Falta MERCADOPAGO_WEBHOOK_SECRET: avisos sem assinatura ainda são conferidos na API, mas configure para recusá-los na entrada." });
      return itens;
    },
  };
}

// Escolhe o provedor conforme o ambiente. Produção NUNCA usa o simulado.
export async function provedor(): Promise<Provedor> {
  const e = await lerEnv();
  const amb = await ambiente();
  const configurado = e.PAGAMENTO_PROVEDOR === "mercadopago" && !!e.MERCADOPAGO_ACCESS_TOKEN;
  if (amb === "producao") {
    if (!configurado) throw new ErroConfiguracao("Pagamento online não configurado: novas cobranças estão bloqueadas.");
    const p = mercadoPago(e);
    if (p.credencialTeste || e.PAYMENT_MODE !== "producao") throw new ErroConfiguracao("Produção exige credenciais APP_USR e PAYMENT_MODE=producao: novas cobranças estão bloqueadas.");
    return p;
  }
  return configurado ? mercadoPago(e) : simulado();
}

export async function pendenciasPagamento(): Promise<string[]> {
  const e = await lerEnv();
  const amb = await ambiente();
  const f: string[] = [];
  if (amb === "producao" && !e.ENDERECO_SITE?.trim()) f.push("Falta ENDERECO_SITE (endereço oficial do site): cobranças bloqueadas.");
  if (e.PAGAMENTO_PROVEDOR !== "mercadopago") f.push(amb === "producao" ? "PAGAMENTO_PROVEDOR não é mercadopago: cobranças bloqueadas." : "Pagamentos em modo simulado (nenhuma cobrança real).");
  else {
    if (!e.MERCADOPAGO_ACCESS_TOKEN) f.push("Falta MERCADOPAGO_ACCESS_TOKEN.");
    if (!e.MERCADOPAGO_WEBHOOK_SECRET) f.push("Falta MERCADOPAGO_WEBHOOK_SECRET.");
    if (!e.MERCADOPAGO_CONTA_ID) f.push("Falta MERCADOPAGO_CONTA_ID (validação da conta recebedora).");
    if (amb === "producao" && e.PAYMENT_MODE !== "producao") f.push("PAYMENT_MODE deve ser 'producao' em produção.");
  }
  return f;
}

export async function contaRecebedoraEsperada() {
  return (await lerEnv()).MERCADOPAGO_CONTA_ID?.trim() || null;
}
