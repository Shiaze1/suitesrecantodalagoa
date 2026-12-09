// Acesso ao D1 independente do Next (recebe o banco por parâmetro), para que o motor de
// reservas rode igual no Worker, nos testes de integração e nas automações.

export type BD = D1Database;
export type Valor = string | number | null;
export type Instrucao = [string, ...Valor[]];

export async function todas<T = Record<string, unknown>>(db: BD, sql: string, ...args: Valor[]) {
  return (await db.prepare(sql).bind(...args).all<T>()).results;
}

export async function uma<T = Record<string, unknown>>(db: BD, sql: string, ...args: Valor[]) {
  return (await db.prepare(sql).bind(...args).first<T>()) ?? undefined;
}

export async function executar(db: BD, sql: string, ...args: Valor[]) {
  return db.prepare(sql).bind(...args).run();
}

// Lote atômico: o D1 executa db.batch() como UMA transação (tudo ou nada).
// Se qualquer instrução falhar (ex.: chave primária de ocupacao_noites), nada é gravado.
export async function lote(db: BD, instrucoes: Instrucao[]) {
  return db.batch(instrucoes.map(([sql, ...args]) => db.prepare(sql).bind(...args)));
}

export function eConflitoDeUnicidade(e: unknown) {
  return e instanceof Error && /UNIQUE constraint failed|SQLITE_CONSTRAINT/i.test(e.message);
}

export function eConflitoDeOcupacao(e: unknown) {
  return e instanceof Error && /ocupacao_noites/i.test(e.message) && eConflitoDeUnicidade(e);
}

export const agoraISO = (agora?: Date) => (agora ?? new Date()).toISOString();

export async function lerConfigBruta<T = unknown>(db: BD, chave: string): Promise<T | undefined> {
  const r = await uma<{ valor: string }>(db, "SELECT valor FROM config WHERE chave = ?", chave);
  return r ? (JSON.parse(r.valor) as T) : undefined;
}

export async function gravarConfigBruta(db: BD, chave: string, valor: unknown, autor?: { id?: number | null; nome: string }) {
  const json = JSON.stringify(valor);
  const em = agoraISO();
  await lote(db, [
    ["INSERT INTO config (chave, valor, atualizado_em) VALUES (?, ?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor, atualizado_em = excluded.atualizado_em", chave, json, em],
    ...(autor ? [["INSERT INTO config_historico (chave, valor, em, usuario_id, usuario_nome) VALUES (?, ?, ?, ?, ?)", chave, json, em, autor.id ?? null, autor.nome] as Instrucao] : []),
  ]);
}

// Código aleatório sem caracteres ambíguos (sem 0/O, 1/I/L). 10 caracteres ≈ 49 bits de entropia.
const ALFABETO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function gerarCodigo(tamanho = 10) {
  const saida: string[] = [];
  while (saida.length < tamanho) {
    const bytes = crypto.getRandomValues(new Uint8Array(tamanho * 2));
    for (const b of bytes) {
      if (b < 248 && saida.length < tamanho) saida.push(ALFABETO[b % 31]); // 248 = 8·31: sem viés
    }
  }
  return saida.join("");
}

export function gerarToken(bytes = 24) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sha256(texto: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Segredo gerado uma única vez por instalação (atômico: o primeiro a gravar vence; os demais leem o mesmo).
export async function segredoPersistente(db: BD, nome: string): Promise<string> {
  const novo = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
  await executar(db, "INSERT INTO config (chave, valor, atualizado_em) VALUES (?, ?, ?) ON CONFLICT (chave) DO NOTHING", `segredo:${nome}`, JSON.stringify(novo), agoraISO());
  const r = await uma<{ valor: string }>(db, "SELECT valor FROM config WHERE chave = ?", `segredo:${nome}`);
  return JSON.parse(r!.valor) as string;
}
