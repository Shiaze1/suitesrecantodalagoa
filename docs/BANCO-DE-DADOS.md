# Banco de dados (Cloudflare D1)

Migrações em `migrations/`:

- `0001_esquema.sql`: estrutura completa.
- `0002_padroes.sql`: canais de venda e catálogo de comodidades, todas **desativadas**.

Nenhuma migração cria suíte, preço, cliente ou reserva. `scripts/demo.sql` é **somente** para desenvolvimento e homologação.

## Grupos de tabelas

| Grupo | Tabelas |
|---|---|
| Configuração | `config` (JSON por chave: `site`, `reservas`, `aparencia`, `faq`, `modelos_mensagem`), `config_historico` |
| Acesso | `usuarios`, `limites` (rate limit), `auditoria` |
| Acomodações | `categorias_suites`, `suites`, `tarifas_semana`, `comodidades`, `suites_comodidades`, `midias`, `suites_midias` |
| Hóspedes | `hospedes`, `reservas_hospedes` |
| Reservas | `reservas`, `reservas_unidades`, `reservas_diarias`, `reservas_servicos`, `politicas_versoes` |
| Inventário | `ocupacao_noites` (PK suíte+noite), `bloqueios` |
| Tarifas | `temporadas`, `tarifas_diarias`, `restricoes_datas`, `regras_desconto` |
| Comercial | `cupons`, `usos_cupons`, `servicos_adicionais`, `canais_reserva` |
| Pagamentos | `pagamentos`, `eventos_pagamento` (idempotência de webhooks), `estornos` (chave única) |
| Operação | `checkins`, `checkouts`, `tarefas_limpeza`, `manutencoes`, `despesas` |
| Comunicação | `notificacoes` (chave única = no máximo um envio) |
| Conteúdo | `depoimentos` (exige autorização), `pontos_regiao` (exige verificação) |
| Calendários | `links_ical` (hash do token), `ical_eventos` (conflitos) |
| Automação | `automacoes_execucoes` (`UNIQUE(tarefa, janela)`) |

## Invariantes

1. Uma noite de uma suíte tem no máximo um ocupante (`ocupacao_noites` PK).
2. `checkout > checkin` (CHECK).
3. Valores monetários são inteiros ≥ 0 (CHECKs).
4. `pagamentos.referencia` é única e é a `external_reference` enviada ao provedor.
5. `eventos_pagamento.id` é único: o mesmo aviso nunca é aplicado duas vezes.
6. `estornos.chave` é única: dois cliques não geram dois estornos.
7. `reservas.valor_pago` é um cache recalculado de pagamentos aprovados menos estornos concluídos.
8. Suítes e reservas com histórico nunca são apagadas (arquivamento); hóspedes podem ser anonimizados (LGPD).

## Comandos

```bash
npx wrangler d1 migrations apply DB --local
```

```bash
npx wrangler d1 migrations apply suites-recanto-da-lagoa-db-staging --remote --env staging
```

Produção: `wrangler d1 migrations apply suites-recanto-da-lagoa-db --remote`, executado pelo `npm run deploy` após a guarda de recursos.

Antes de migrar produção, faça um backup: `npx wrangler d1 export suites-recanto-da-lagoa-db --remote --output backup-AAAA-MM-DD.sql`. O arquivo **não** deve ir para o repositório; o `.gitignore` já o bloqueia. O D1 também oferece restauração por *Time Travel* (até 30 dias).
