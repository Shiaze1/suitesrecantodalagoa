// Teste ponta a ponta contra o WORKER real (OpenNext + wrangler dev, D1 local isolado em pasta temporária).
// Pré-requisito: `npx opennextjs-cloudflare build`. Nada é cobrado: pagamentos em modo simulado (AMBIENTE=desenvolvimento).
// Uso: node tests/executar.mjs
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

const PORTA = 8799;
const BASE = `http://localhost:${PORTA}`;
const SENHA = "SenhaTesteE2E-2026";
const pasta = mkdtempSync(join(tmpdir(), "pepe-e2e-"));
const wr = (args) => execFileSync("npx", ["wrangler", ...args, "--persist-to", pasta], { stdio: "pipe", encoding: "utf8" });
const falhas = [];
const ok = (cond, msg) => { if (!cond) falhas.push(msg); console.log(`${cond ? "✓" : "✗"} ${msg}`); };

if (!existsSync(".open-next/worker.js")) { console.error("Rode `npx opennextjs-cloudflare build` antes."); process.exit(1); }
wr(["d1", "migrations", "apply", "DB", "--local"]);
wr(["d1", "execute", "DB", "--local", "--file", "scripts/demo.sql"]);

const vars = ["AMBIENTE:desenvolvimento", `ADMIN_SENHA:${SENHA}`, `ENDERECO_SITE:${BASE}`].flatMap((v) => ["--var", v]);
const srv = spawn("npx", ["wrangler", "dev", "--local", "--port", String(PORTA), "--persist-to", pasta, "--test-scheduled", ...vars], { stdio: ["ignore", "pipe", "pipe"], detached: true });
let log = "";
srv.stdout.on("data", (d) => (log += d));
srv.stderr.on("data", (d) => (log += d));
const encerrar = () => { try { process.kill(-srv.pid); } catch {} rmSync(pasta, { recursive: true, force: true }); };

async function aguardar() {
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(`${BASE}/robots.txt`)).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("Worker não subiu:\n" + log.slice(-3000));
}

const data = (d) => { const x = new Date(Date.now() + d * 86400000); return x.toISOString().slice(0, 10); };

try {
  await aguardar();
  const nav = await chromium.launch();
  const p = await nav.newPage();
  const erros = [];
  p.on("pageerror", (e) => erros.push(e.message));

  // --- site público
  for (const rota of ["/", "/suites", "/suites/demo-1", "/sobre", "/galeria", "/localizacao", "/contato", "/ajuda", "/politicas/cancelamento", "/minhas-reservas"]) {
    const r = await p.goto(BASE + rota);
    ok(r?.status() === 200, `GET ${rota} → ${r?.status()}`);
  }
  ok((await (await fetch(`${BASE}/robots.txt`)).text()).includes("Disallow: /"), "robots bloqueia indexação enquanto o site não é publicado");
  const h = await fetch(BASE + "/");
  ok(h.headers.get("x-content-type-options") === "nosniff" && !!h.headers.get("content-security-policy"), "cabeçalhos de segurança presentes");

  // --- reserva pelo site
  const ci = data(10), co = data(12);
  await p.goto(`${BASE}/disponibilidade?checkin=${ci}&checkout=${co}&adultos=2`);
  ok(await p.getByText("Suíte Demonstração 1").first().isVisible(), "disponibilidade lista as suítes");
  await p.locator('a[href^="/reserva/nova"]').first().click();
  await p.waitForURL(/\/reserva\/nova/);
  await p.fill('input[name="nome"]', "Hóspede de Teste");
  await p.fill('input[name="email"]', "hospede.teste@example.com");
  await p.fill('input[name="telefone"]', "48999990000");
  await p.check('input[name="aceite"]');
  await p.locator('form:has(input[name="aceite"]) button[type="submit"]').click();
  await p.waitForURL(/\/reserva\/[A-Z0-9-]+\/pagamento/, { timeout: 30000 });
  const codigo = p.url().match(/\/reserva\/([A-Z0-9-]+)\/pagamento/)[1];
  ok(!!codigo, `reserva criada (${codigo}) e redirecionada ao pagamento`);
  await p.getByRole("button", { name: /Pix/ }).first().click();
  await p.getByText(/Copiar código/).waitFor({ timeout: 30000 });
  ok(true, "cobrança Pix (simulada) gerada com código copia e cola");
  await p.getByRole("button", { name: /Simular pagamento aprovado/ }).click();
  await p.waitForFunction(() => /confirmad/i.test(document.body.innerText), null, { timeout: 30000 }).catch(() => {});
  await p.goto(`${BASE}/reserva/${codigo}`);
  ok(/confirmad/i.test(await p.locator("body").innerText()), "reserva confirmada após pagamento simulado");
  const v = await p.goto(`${BASE}/reserva/${codigo}/voucher`);
  ok(v?.status() === 200 && (await p.locator("body").innerText()).includes(codigo), "voucher acessível ao hóspede");

  // --- mesmas datas não podem ser vendidas de novo para a mesma suíte
  await p.goto(`${BASE}/disponibilidade?checkin=${ci}&checkout=${co}&adultos=2`);
  const corpo = await p.locator("body").innerText();
  ok((await p.locator('a[href^="/reserva/nova"]').count()) === 1 && !!corpo, "suíte vendida deixa de aparecer como disponível no período");

  // --- acesso sem token é negado
  const anon = await nav.newPage();
  await anon.goto(`${BASE}/reserva/${codigo}`);
  ok(!(await anon.locator("body").innerText()).includes("hospede.teste@example.com"), "dados da reserva não aparecem sem o link seguro");

  // --- painel
  await p.goto(`${BASE}/admin/login`);
  await p.fill('input[name="usuario"]', "proprietario");
  await p.fill('input[name="senha"]', SENHA);
  await p.getByRole("button", { name: "Entrar" }).click();
  await p.waitForURL((u) => !u.pathname.endsWith("/login"), { timeout: 20000 });
  const rotas = ["", "/primeiros-passos", "/calendario", "/reservas", `/reservas/${codigo}`, "/reservas/nova", "/recepcao", "/limpeza", "/manutencao", "/bloqueios", "/hospedes", "/suites", "/suites/nova", "/suites/1", "/categorias", "/tarifas", "/comercial", "/canais", "/financeiro", "/despesas", "/relatorios", "/site", "/aparencia", "/midias", "/conteudo", "/politicas", "/configuracoes", "/notificacoes", "/integracoes", "/usuarios", "/auditoria", "/conta"];
  for (const r of rotas) {
    const resp = await p.goto(`${BASE}/admin${r}`);
    const txt = await p.locator("body").innerText();
    ok(resp?.status() === 200 && !/Application error|Internal Server Error/i.test(txt), `painel /admin${r} → ${resp?.status()}`);
  }
  const csv = await p.request.get(`${BASE}/admin/relatorios/csv?tipo=reservas&inicio=${data(0)}&fim=${data(60)}`);
  ok(csv.status() === 200 && (await csv.text()).includes(codigo), "exportação CSV contém a reserva");
  ok((await (await fetch(`${BASE}/admin/relatorios/csv?tipo=reservas`)).status) === 403, "CSV exige login");
  ok((await fetch(`${BASE}/api/automacoes`, { method: "POST" })).status === 403, "automações recusam chamada sem token");
  ok(erros.length === 0, `sem erros de JavaScript no navegador ${erros.slice(0, 3).join(" | ")}`);
  await nav.close();
} catch (e) {
  falhas.push(String(e?.stack ?? e));
  console.error(e, "\n--- log do worker ---\n", log.slice(-4000));
} finally {
  encerrar();
}
console.log(falhas.length ? `\n${falhas.length} falha(s).` : "\nTodos os cenários passaram.");
process.exit(falhas.length ? 1 : 0);
