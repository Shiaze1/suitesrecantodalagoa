# Cloudflare

Recursos **exclusivos** da Pepe Suítes. A guarda `npm run guarda` impede deploy que aponte para recursos de outro projeto.

| Recurso | Produção | Homologação |
|---|---|---|
| Worker | `pepe-suites` | `pepe-suites-staging` |
| D1 | `pepe-suites-db` | `pepe-suites-db-staging` |
| R2 | `pepe-suites-media` | `pepe-suites-media-staging` |
| Cron | `*/15 * * * *` | `*/15 * * * *` |

## Criar os recursos (somente com autorização do proprietário)

D1 e R2 têm cota gratuita; o uso acima da cota é cobrado. Com a autorização, execute na conta da Pepe Suítes:

```bash
npx wrangler d1 create pepe-suites-db-staging
```

```bash
npx wrangler r2 bucket create pepe-suites-media-staging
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
