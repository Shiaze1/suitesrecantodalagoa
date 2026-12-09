// Compila (EXPLAIN) toda instrução SQL literal do código-fonte contra o esquema real das migrations.
// Pega nomes de colunas/tabelas errados em ações que os outros testes não exercitam.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { bancoDeTeste } from "../apoio/d1.ts";

const RAIZ = new URL("../../src/", import.meta.url).pathname;

function arquivos(d: string): string[] {
  return readdirSync(d).flatMap((n) => {
    const c = join(d, n);
    return statSync(c).isDirectory() ? arquivos(c) : /\.(ts|tsx)$/.test(n) ? [c] : [];
  });
}

// Literais (aspas duplas ou crases) que começam com um comando SQL.
const RE = /(["`])\s*((?:SELECT|INSERT|UPDATE|DELETE|WITH)\s[\s\S]*?)\1/g;

function extrair() {
  const lista: { arquivo: string; sql: string }[] = [];
  for (const a of arquivos(RAIZ)) {
    const t = readFileSync(a, "utf8");
    for (const m of t.matchAll(RE)) {
      let sql = m[2];
      if (m[1] === '"' && sql.includes("\n")) continue;
      // Interpolações: listas IN (${...}) viram um placeholder; demais trechos dinâmicos ficam vazios.
      sql = sql.replace(/\$\{[^}]*map\(\(\) => "\?"\)[^}]*\}/g, "?").replace(/\$\{[^}]*\}/g, "");
      if (!/\b(FROM|INTO|UPDATE|SET)\b/i.test(sql)) continue;
      lista.push({ arquivo: a.replace(RAIZ, "src/"), sql });
    }
  }
  return lista;
}

test("toda instrução SQL do código compila contra o esquema", async () => {
  const { db, fechar } = await bancoDeTeste();
  const erros: string[] = [];
  const lista = extrair();
  try {
    for (const { arquivo, sql } of lista) {
      try {
        await db.prepare("EXPLAIN " + sql).bind(...Array((sql.match(/\?/g) ?? []).length).fill(null)).all();
      } catch (e) {
        const msg = String((e as Error).message);
        // Trechos montados dinamicamente (WHERE ${onde}) podem ficar incompletos: só acusamos coluna/tabela inexistente.
        if (/no such (column|table)/i.test(msg)) erros.push(`${arquivo}: ${msg}\n   ${sql.replace(/\s+/g, " ").slice(0, 160)}`);
      }
    }
  } finally {
    await fechar();
  }
  assert.ok(lista.length > 100, `poucas instruções encontradas (${lista.length})`);
  assert.deepEqual(erros, []);
});
