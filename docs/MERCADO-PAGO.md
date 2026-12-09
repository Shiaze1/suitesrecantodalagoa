# Mercado Pago

## Métodos

| Método | Implementação | Observações |
|---|---|---|
| Pix | `POST /v1/payments` com `payment_method_id=pix` | QR e copia-e-cola na página; validade mínima de 30 min (regra do MP); a reserva fica presa até o prazo |
| Cartão | Checkout Pro (`/checkout/preferences`) | Nenhum dado de cartão passa pelo site. Parcelas até o máximo configurado |
| Boleto | Checkout Pro restrito a boleto | **Desativado por padrão** (compensação em até 3 dias úteis) |
| Manual | Lançado no painel (dinheiro, Pix direto, maquininha, transferência) | Auditado, com responsável |

Uma reserva pode ter **vários pagamentos**: sinal + saldo, complementos, consumo. `reservas.valor_pago` é recalculado a partir deles.

## Modelos de cobrança

Configuráveis em Painel → Configurações:

- integral antecipado;
- sinal percentual + saldo;
- valor fixo antecipado + saldo;
- manual (sem cobrança online; confirmação pela equipe).

> Juros e parcelas sem juros: o **Mercado Pago aplica as condições configuradas na conta do vendedor**. Os campos do painel servem para exibir as condições ao hóspede e precisam ser **iguais** ao contratado no MP. Confirme antes de abrir vendas.

## Segredos (Cloudflare)

| Nome | Obrigatório | Descrição |
|---|---|---|
| `PAGAMENTO_PROVEDOR` | sim | `mercadopago` (sem isso: simulado fora de produção; bloqueado em produção) |
| `PAYMENT_MODE` | sim em produção | `producao` (exige token `APP_USR-`) ou `teste` |
| `MERCADOPAGO_ACCESS_TOKEN` | sim | Access Token da **conta da Suítes Recanto da Lagoa** |
| `MERCADOPAGO_WEBHOOK_SECRET` | recomendado | Assinatura secreta do webhook; com ela, aviso sem assinatura válida é recusado |
| `MERCADOPAGO_CONTA_ID` | recomendado | `collector_id` esperado; pagamento para outra conta vira divergência |
| `ENDERECO_SITE` | sim em produção | Endereço oficial (https). Sem ele, cobranças e links ficam bloqueados |

Nunca reutilize credenciais ou webhooks de outro projeto. O diagnóstico em Painel → Integrações confere o token, a conta e o webhook.

## Webhook

URL: `https://ENDERECO_SITE/api/webhooks/mercadopago` (evento **Pagamentos**). Ao receber:

1. confere a assinatura `x-signature` (HMAC-SHA256 de `id:…;request-id:…;ts:…;`, comparação em tempo constante);
2. ignora tudo que não for `payment`;
3. **consulta o pagamento na API** (nunca usa o conteúdo do aviso);
4. aplica de forma idempotente (`eventos_pagamento`) e valida valor, moeda, referência e conta recebedora.

Divergências (valor diferente, conta errada, pagamento após expiração sem disponibilidade, chargeback) ficam em `reservas.divergencia` e aparecem no Financeiro.

## Conciliação

Automática a cada 15 minutos e pelo botão "Conciliar com Mercado Pago". Consulta pendentes dos últimos 3 dias e estornos em andamento, e cancela no provedor cobranças de reservas já expiradas.

## Estornos

Painel → Reserva → Pagamentos → Estornar (permissão `financeiro.estornar`):

- valor parcial ou total;
- chave de idempotência única;
- conferência do saldo estornável no provedor.

Pagamentos manuais geram um registro de devolução manual. Contestação (chargeback) marca divergência.

## Testes sem cobrança real

- **Sem credenciais** (dev/homologação): provedor simulado, com o botão "Simular pagamento aprovado" (inexistente em produção).
- **Credenciais `TEST-`** em homologação: fluxo real do MP com contas de teste.
- **Nunca** faça cobrança real em teste sem autorização do proprietário.
