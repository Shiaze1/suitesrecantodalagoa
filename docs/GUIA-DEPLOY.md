# Guia de deploy

> Nada deve ser publicado em produção nem criado em conta paga sem autorização do proprietário.

## 1. Pré-requisitos

- Conta Cloudflare **da Suítes Recanto da Lagoa** (não usar a de outro projeto).
- Conta Mercado Pago da Suítes Recanto da Lagoa (credenciais de teste para homologação).
- Conta Resend com domínio verificado (quando houver domínio).
- CI verde no GitHub.

## 2. Homologação

1. Crie o D1 e o R2 de homologação ([CLOUDFLARE.md](CLOUDFLARE.md)) e preencha o `database_id` em `env.staging`.
2. Defina os segredos com `--env staging`:
   - `ADMIN_SENHA`;
   - `PAGAMENTO_PROVEDOR=mercadopago`;
   - `PAYMENT_MODE=teste`;
   - `MERCADOPAGO_ACCESS_TOKEN=TEST-…`;
   - `MERCADOPAGO_WEBHOOK_SECRET`;
   - `MERCADOPAGO_CONTA_ID`;
   - `ENDERECO_SITE` (url do worker de homologação).
3. Rode `npm run deploy:staging`, ou o workflow **Deploy (manual)** com destino `staging`. O script roda a guarda, o build, as migrações remotas e o deploy.
4. Opcional: `npx wrangler d1 execute suites-recanto-da-lagoa-db-staging --remote --env staging --file scripts/demo.sql`.
5. No MP (aplicação de teste), configure o webhook para `ENDERECO_SITE/api/webhooks/mercadopago`, evento Pagamentos.
6. Percorra o [CHECKLIST-PRODUCAO.md](CHECKLIST-PRODUCAO.md) em homologação.

## 3. Produção (somente com autorização)

1. Recursos de produção criados e `database_id` preenchido.
2. Segredos de produção:
   - `PAYMENT_MODE=producao`;
   - token `APP_USR-…` da conta da Suítes Recanto da Lagoa;
   - webhook secret;
   - conta;
   - `ENDERECO_SITE` com o domínio oficial;
   - Resend.
3. Backup do banco antes de migrar (se já houver dados).
4. Rode `npm run deploy`. Ele exige `--confirmar-producao`, embutido no script. Pelo GitHub: workflow **Deploy (manual)**, destino `production`, digitando `PUBLICAR-PRODUCAO`. Configure o ambiente `production` no GitHub com revisores obrigatórios.
5. Domínio personalizado no Worker. Remova o segredo `ADMIN_SENHA` depois de criar os usuários.
6. Diagnóstico em Painel → Integrações tudo ✅. Só então abra vendas e publique o site.

## 4. Reverter

- Código: `npx wrangler rollback` (versão anterior do Worker).
- Banco: D1 Time Travel (`wrangler d1 time-travel restore`) ou importação do backup.
- Migrações são somente aditivas. Nunca apague colunas com dados em produção sem backup e plano.
