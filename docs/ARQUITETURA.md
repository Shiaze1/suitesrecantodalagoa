# Arquitetura

## Visão geral

```
Navegador ──► Cloudflare Worker (worker.ts)
                 ├─ redireciona *.workers.dev → ENDERECO_SITE (exceto /api/)
                 ├─ scheduled (cron 15 min) → POST /api/automacoes (token efêmero)
                 └─ OpenNext → Next.js 16 (App Router, React 19, Server Actions)
                        ├─ src/app/(site)        site público + reserva + pagamento + voucher
                        ├─ src/app/admin         painel (PMS) com permissões por papel
                        ├─ src/app/api           webhooks, automações, iCal, upload multipart
                        └─ src/lib               regras de negócio
                              ├─ hospedagem/     PURO: datas, tarifas, regras, configuração
                              └─ motor/          D1: inventário, cotação, reservas, bloqueios, relatórios
              D1 (SQLite)  ◄── todas as gravações críticas em db.batch() (transação atômica)
              R2           ◄── mídias públicas (/midia/…) e documentos privados
```

- **Puro** (`src/lib/hospedagem`): sem banco nem rede. Datas locais `America/Sao_Paulo`, períodos `[checkin, checkout)`, dinheiro em centavos inteiros, cálculo de diárias, taxas, descontos e parcelamento. Testado isoladamente.
- **Motor** (`src/lib/motor`): recebe um `D1Database` e é testado contra um D1 local real (Miniflare).
- **Servidor** (`src/lib/*.ts`): ambiente, autenticação, pagamentos, e-mail, mídias, notificações.
- **Interface**: páginas de servidor. Interatividade mínima no cliente (calendário de datas, tela de pagamento, envio de mídias).

## Inventário e antioverbooking

Tabela `ocupacao_noites` com **chave primária `(suite_id, noite)`**. Cada noite de cada suíte só pode ter uma linha: de uma reserva (confirmada ou pendente com prazo) ou de um bloqueio.

Criar ou alterar uma reserva é um único `db.batch()`:

1. libera bloqueios temporários vencidos (`liberarVencidas`), sem depender do cron;
2. insere a reserva, as unidades e as diárias;
3. insere as noites em `ocupacao_noites` com `INSERT … SELECT … WHERE status_reserva <> 'cancelada'`.

Se outra reserva já ocupou qualquer noite, a PK falha, **o lote inteiro é desfeito** e o cliente recebe "datas indisponíveis". Teste: 20 compradores simultâneos pela mesma suíte geram exatamente 1 reserva (`tests/integracao/motor.test.ts`).

A disponibilidade **nunca** vem do navegador. O servidor recalcula preço e disponibilidade em cada etapa e compara com o `total_visto` exibido ao cliente; se mudou, pede nova confirmação.

## Estados independentes

| Dimensão | Valores |
|---|---|
| `status_reserva` | provisoria, pendente, confirmada, cancelada, expirada |
| `status_pagamento` | nao_pago, parcial, pago, estornado_parcial, estornado, divergente, nao_aplicavel |
| `status_estadia` | aguardando, hospedado, finalizada, nao_compareceu |
| `suites.status_operacional` | limpa, aguardando_limpeza, em_limpeza, inspecao, pronta, manutencao, interditada |

## Fluxo de reserva online

1. `/disponibilidade` → cotação no servidor (`cotar`).
2. `/reserva/nova` → dados do hóspede, aceite das políticas (guarda a versão aceita) e verificação antirrobô (honeypot e limite por IP).
3. A reserva fica `pendente` com `expira_em` = prazo do Pix ou do cartão, e as noites ficam presas.
4. `/reserva/CODIGO/pagamento` → Pix (QR e copia-e-cola) ou cartão (Checkout Pro). Consulta periódica ao servidor.
5. Webhook ou conciliação → `aplicarCobranca` → confirma, envia voucher e grava no histórico.
6. Pagamento após o prazo: se as noites ainda estão livres, reconfirma; senão, marca divergência e orienta o estorno.

Acesso do hóspede sem conta: link com token HMAC (`?t=`) ou consulta por código + e-mail (com limite de tentativas), que grava um cookie.

## Automações (idempotentes)

`executarAutomacoes` roda a cada 15 minutos. Cada tarefa grava `(tarefa, janela)` em `automacoes_execucoes` com `UNIQUE`, então chamadas repetidas não duplicam efeitos. Tarefas:

- expiração (sempre);
- conciliação (a cada 15 min);
- lembrete de pagamento;
- lembretes de entrada e saída e pedido de avaliação (a partir das 9h);
- iCal (de hora em hora);
- retenção (diária).

## Aparência

Aparência = JSON com `publicada` e `rascunho` em `config.aparencia`, com histórico em `config_historico`. Os tokens do tema viram variáveis CSS `--t-*` injetadas no layout raiz. A prévia usa o cookie `pepe_previa=1` e só vale para a equipe com permissão `site`. O painel usa sempre o tema neutro.
