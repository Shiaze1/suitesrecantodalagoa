import "server-only";
import { banco } from "./db";
import { executar, todas } from "./motor/bd";

// Histórico de auditoria: toda operação relevante grava quem fez, quando, o quê e os valores.

export type Ator = { tipo: "usuario" | "cliente" | "sistema"; id?: number | null; nome: string };

export const SISTEMA: Ator = { tipo: "sistema", nome: "Sistema" };

// Campos que nunca vão para o histórico.
const SENSIVEIS = /senha|confirmacao|^pin$|token|segredo|documento|cpf|cartao|\$ACTION/i;

function limpar(v: unknown): unknown {
  if (v instanceof FormData) v = Object.fromEntries(v);
  if (v && typeof v === "object" && !Array.isArray(v)) {
    return Object.fromEntries(
      Object.entries(v as Record<string, unknown>)
        .filter(([k]) => !SENSIVEIS.test(k) && !k.startsWith("$"))
        .map(([k, x]) => [k, x instanceof File ? `(arquivo ${x.name})` : limpar(x)]),
    );
  }
  return v;
}

const json = (v: unknown) => (v === undefined ? null : JSON.stringify(limpar(v)).slice(0, 20_000));

export async function auditar(ator: Ator, acao: string, alvo?: string | null, antes?: unknown, depois?: unknown, motivo?: string | null) {
  try {
    await executar(
      await banco(),
      "INSERT INTO auditoria (em, ator_tipo, ator_id, ator_nome, acao, alvo, antes, depois, motivo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      new Date().toISOString(), ator.tipo, ator.id ?? null, ator.nome, acao, alvo ?? null, json(antes), json(depois), motivo ?? null,
    );
  } catch (e) {
    // O histórico nunca impede a operação principal; a falha fica no log do Worker.
    console.error("[auditoria] não gravou", acao, alvo, e);
  }
}

export type RegistroAuditoria = {
  id: number;
  em: string;
  ator_tipo: Ator["tipo"];
  ator_id: number | null;
  ator_nome: string;
  acao: string;
  alvo: string | null;
  antes: string | null;
  depois: string | null;
  motivo: string | null;
};

export async function listarAuditoria(filtro: { busca?: string; ator?: string; acao?: string; de?: string; ate?: string; limite?: number }) {
  const onde: string[] = [];
  const args: string[] = [];
  if (filtro.busca) {
    onde.push("(alvo LIKE ? OR antes LIKE ? OR depois LIKE ? OR motivo LIKE ?)");
    const t = `%${filtro.busca}%`;
    args.push(t, t, t, t);
  }
  if (filtro.ator) {
    onde.push("ator_tipo = ?");
    args.push(filtro.ator);
  }
  if (filtro.acao) {
    onde.push("acao LIKE ?");
    args.push(`${filtro.acao}%`);
  }
  if (filtro.de) {
    onde.push("em >= ?");
    args.push(`${filtro.de}T03:00:00.000Z`);
  }
  if (filtro.ate) {
    onde.push("em < ?");
    args.push(new Date(Date.parse(filtro.ate + "T03:00:00.000Z") + 86_400_000).toISOString());
  }
  const limite = Math.min(Math.max(filtro.limite ?? 200, 1), 1000);
  return todas<RegistroAuditoria>(
    await banco(),
    `SELECT * FROM auditoria ${onde.length ? `WHERE ${onde.join(" AND ")}` : ""} ORDER BY id DESC LIMIT ${limite}`,
    ...args,
  );
}
