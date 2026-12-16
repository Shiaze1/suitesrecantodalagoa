// Guarda de isolamento: impede que este projeto rode migrações ou deploys contra recursos
// do projeto Viagens Certas (ou de qualquer projeto que não seja a Suítes Recanto da Lagoa).
//   node scripts/guarda-recursos.mjs [--env staging|production] [--confirmar-producao]
import { readFileSync } from "node:fs";

const PROIBIDOS = [/^passagens/i, /viagens/i, /59a82e14-b959-4f91-b7aa-035aadc056da/i, /nh.?transportes/i, /jp.?transportes/i];
const args = process.argv.slice(2);
const env = args[args.indexOf("--env") + 1] && args.includes("--env") ? args[args.indexOf("--env") + 1] : "local";

const texto = readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8")
  .replace(/^\s*\/\/.*$/gm, "")
  .replace(/,(\s*[}\]])/g, "$1");
const cfg = JSON.parse(texto);
const alvo = env === "staging" ? { ...cfg, ...cfg.env.staging } : cfg;

const erros = [];
const conferir = (rotulo, valor) => {
  if (!valor) return;
  if (PROIBIDOS.some((p) => p.test(String(valor)))) erros.push(`${rotulo} = "${valor}" pertence a outro projeto.`);
  if (rotulo !== "database_id" && !String(valor).startsWith("suites-recanto-da-lagoa")) erros.push(`${rotulo} = "${valor}" não começa com "suites-recanto-da-lagoa".`);
};
conferir("name", alvo.name);
for (const d of alvo.d1_databases ?? []) {
  conferir("database_name", d.database_name);
  conferir("database_id", d.database_id);
}
for (const b of alvo.r2_buckets ?? []) conferir("bucket_name", b.bucket_name);

if (env === "staging" && alvo.name !== "suites-recanto-da-lagoa-staging") erros.push("O ambiente staging deve usar o worker suites-recanto-da-lagoa-staging.");
if (env !== "local") {
  for (const d of alvo.d1_databases ?? []) {
    if (/^0{8}-/.test(d.database_id)) erros.push(`database_id de ${d.database_name} ainda não foi preenchido (crie o banco: npx wrangler d1 create ${d.database_name}).`);
  }
}
if (env === "production" && !args.includes("--confirmar-producao")) erros.push("Deploy de produção exige --confirmar-producao.");
if (env === "production" && process.env.CI && process.env.SRL_LIBERAR_PRODUCAO !== "sim") {
  erros.push("No CI, produção só com a variável SRL_LIBERAR_PRODUCAO=sim (aprovação manual do proprietário).");
}

if (erros.length) {
  console.error("✖ Guarda de recursos bloqueou a operação:\n  - " + erros.join("\n  - "));
  process.exit(1);
}
console.log(`✔ Guarda de recursos: ambiente "${env}" usa apenas recursos suites-recanto-da-lagoa.`);
