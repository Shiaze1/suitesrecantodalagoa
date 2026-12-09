// Banco D1 de teste em memória (Miniflare via wrangler.getPlatformProxy), com as migrations aplicadas.
// É o MESMO motor SQLite/D1 usado pelo `wrangler dev`: db.batch() transacional e restrições reais.
import { readdirSync, readFileSync } from "node:fs";
import { getPlatformProxy } from "wrangler";

const PASTA = new URL("../../", import.meta.url).pathname;

export function instrucoesSql(texto: string) {
  return texto
    .split("\n")
    .filter((l) => !l.trim().startsWith("--"))
    .join("\n")
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.replace(/--[^\n']*$/gm, "").trim())
    .filter(Boolean);
}

export async function bancoDeTeste(extras: string[] = []) {
  const proxy = await getPlatformProxy<{ DB: D1Database }>({ configPath: PASTA + "wrangler.jsonc", persist: false });
  const db = proxy.env.DB;
  const arquivos = readdirSync(PASTA + "migrations").filter((f) => f.endsWith(".sql")).sort();
  for (const f of arquivos) {
    for (const sql of instrucoesSql(readFileSync(PASTA + "migrations/" + f, "utf8"))) await db.prepare(sql).run();
  }
  for (const sql of extras) await db.prepare(sql).run();
  return { db, fechar: () => proxy.dispose() };
}

const agora = new Date().toISOString();

// Cria uma categoria e N suítes vendáveis/publicadas com preço base fixo (somente testes).
export async function semearSuites(db: D1Database, n = 2, precoBase = 20000) {
  await db.prepare("INSERT INTO categorias_suites (nome, slug, criado_em, atualizado_em) VALUES ('Teste', 'teste', ?, ?)").bind(agora, agora).run();
  const ids: number[] = [];
  for (let i = 1; i <= n; i++) {
    const r = await db
      .prepare(
        `INSERT INTO suites (categoria_id, numero, nome, slug, capacidade_max, adultos_max, criancas_max, hospedes_inclusos, preco_base, preco_hospede_adicional, preco_crianca, publica, criado_em, atualizado_em)
         VALUES (1, ?, ?, ?, 4, 3, 2, 2, ?, 5000, 3000, 1, ?, ?) RETURNING id`,
      )
      .bind(String(i).padStart(2, "0"), `Suíte ${i}`, `suite-${i}`, precoBase, agora, agora)
      .first<{ id: number }>();
    ids.push(r!.id);
  }
  await db.prepare("INSERT INTO config (chave, valor) VALUES ('reservas', ?)").bind(JSON.stringify({ vendasAbertas: true, horaCheckin: "14:00", horaCheckout: "12:00", antecedenciaMinHoras: 0 })).run();
  return ids;
}
