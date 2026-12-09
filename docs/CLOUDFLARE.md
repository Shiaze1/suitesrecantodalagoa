# Cloudflare

Recursos **exclusivos** da Suítes Recanto da Lagoa. A guarda `npm run guarda` impede deploy que aponte para recursos de outro projeto.

| Recurso | Produção | Homologação |
|---|---|---|
| Worker | `suites-recanto-da-lagoa` | `suites-recanto-da-lagoa-staging` |
| D1 | `suites-recanto-da-lagoa-db` | `suites-recanto-da-lagoa-db-staging` |
| R2 | `suites-recanto-da-lagoa-media` | `suites-recanto-da-lagoa-media-staging` |
| Cron | `*/15 * * * *` | `*/15 * * * *` |

## Criar os recursos (somente com autorização do proprietário)

D1 e R2 têm cota gratuita; o uso acima da cota é cobrado. Com a autorização, execute na conta da Suítes Recanto da Lagoa:

```bash
npx wrangler d1 create suites-recanto-da-lagoa-db-staging
```

```bash
npx wrangler r2 bucket create suites-recanto-da-lagoa-media-staging
```

Copie o `database_id` retornado para `wrangler.jsonc` (bloco `env.staging`). Repita sem `-staging` para produção.

## Segredos

```bash
npx wrangler secret put MERCADOPAGO_ACCESS_TOKEN --env staging
```

Outros segredos: `MERCADOPAGO_WEBHOOK_SECRET`, `MERCADOPAGO_CONTA_ID`, `RESEND_API_KEY`, `ADMIN_SENHA` (apenas para criar o primeiro usuário; remova depois).

Variáveis não secretas: `PAGAMENTO_PROVEDOR`, `PAYMENT_MODE`, `ENDERECO_SITE`, `EMAIL_REMETENTE`. Use `wrangler secret put` ou o painel do Cloudflare.

## Domínio

Nenhum domínio foi registrado. Depois que o proprietário registrar um, adicione-o como *Custom Domain* do worker e defina `ENDERECO_SITE`. Acessos por `*.workers.dev` são redirecionados ao domínio oficial (exceto `/api/`).

## Observabilidade

`observability.enabled = true` (logs do Worker). Erros de pagamento, notificações e automações são registrados com prefixo (`[notificacoes]`, `[midias]`…). As execuções das automações aparecem em Painel → Integrações.
