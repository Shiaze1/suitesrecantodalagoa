# Pepe Suítes — Recanto da Lagoa

> Seu refúgio em cada temporada.

Plataforma própria de hospedagem: site com reserva direta, sistema de gestão da propriedade (PMS), pagamentos pelo Mercado Pago, voucher digital, finanças, relatórios e editor de aparência. Roda no **Cloudflare Workers** (OpenNext) com **D1** (banco) e **R2** (fotos e vídeos).

Projeto **independente**: identidade, repositório, banco, armazenamento, credenciais e ciclo de deploy próprios. Nenhum dado, credencial ou recurso de outro projeto é usado (veja `scripts/guarda-recursos.mjs`).

## Situação atual

- Código completo e testado localmente: tipos, lint, 41 testes unitários e de integração, 55 cenários ponta a ponta no worker real.
- **Nada foi publicado em produção, nenhum recurso pago foi criado e nenhum domínio foi registrado.**
- O site começa em **modo preparação** (não indexado), com **vendas fechadas** e **sem suítes, preços, clientes ou reservas**. Tudo isso é cadastrado pelo proprietário. A lista completa está em [`docs/PENDENCIAS-PROPRIETARIO.md`](docs/PENDENCIAS-PROPRIETARIO.md).

## Começar (desenvolvimento)

```bash
npm ci
```

```bash
cp .dev.vars.example .dev.vars
```

```bash
npm run cf-typegen
```

```bash
npx wrangler d1 migrations apply DB --local
```

```bash
npx wrangler d1 execute DB --local --file scripts/demo.sql
```

```bash
npm run dev
```

Painel: `http://localhost:3000/admin`, usuário `proprietario`, senha definida em `ADMIN_SENHA` no `.dev.vars`. Troque-a no primeiro acesso. Sem credenciais do Mercado Pago, os pagamentos funcionam em **modo simulado** (somente fora de produção).

`scripts/demo.sql` contém **dados fictícios de demonstração**. Use só em desenvolvimento ou homologação.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run lint` / `npm run typecheck` | Qualidade e tipos |
| `npm test` | Testes unitários e de integração (D1 local real, concorrência) |
| `npx opennextjs-cloudflare build && npm run test:e2e` | Build do worker e teste ponta a ponta com navegador |
| `npm run preview` | Worker localmente |
| `npm run deploy:staging` / `npm run deploy` | Publicação (exige autorização; veja o guia de deploy) |

## Documentação

| Documento | Conteúdo |
|---|---|
| [ARQUITETURA](docs/ARQUITETURA.md) | Camadas, fluxos, estados, antioverbooking |
| [DECISOES](docs/DECISOES.md) | Decisões técnicas e seus porquês |
| [BANCO-DE-DADOS](docs/BANCO-DE-DADOS.md) | Tabelas, invariantes, migrações |
| [INTEGRACOES](docs/INTEGRACOES.md) | E-mail, iCal, WhatsApp, Instagram, analytics |
| [MERCADO-PAGO](docs/MERCADO-PAGO.md) | Pix, cartão, webhooks, estornos, conciliação |
| [CLOUDFLARE](docs/CLOUDFLARE.md) | Workers, D1, R2, cron, segredos |
| [GUIA-ADMINISTRADOR](docs/GUIA-ADMINISTRADOR.md) | Uso do painel no dia a dia |
| [GUIA-DEPLOY](docs/GUIA-DEPLOY.md) | Homologação e produção passo a passo |
| [TESTES](docs/TESTES.md) | Estratégia e como rodar |
| [SEGURANCA](docs/SEGURANCA.md) | Ameaças, controles, LGPD |
| [CHECKLIST-PRODUCAO](docs/CHECKLIST-PRODUCAO.md) | Itens obrigatórios antes de abrir vendas |
| [PENDENCIAS-PROPRIETARIO](docs/PENDENCIAS-PROPRIETARIO.md) | O que só o proprietário pode fornecer ou decidir |
| [MATRIZ-AUDITORIA](docs/MATRIZ-AUDITORIA.md) | Auditoria da base reaproveitada e da conversão |
| [RELATORIO-FINAL](docs/RELATORIO-FINAL.md) | Resumo do que foi entregue |
