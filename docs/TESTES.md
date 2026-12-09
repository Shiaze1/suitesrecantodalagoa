# Testes

| Camada | Comando | O que cobre |
|---|---|---|
| Unitários | `npm run test:unit` | Datas e fuso, períodos, tarifas (temporadas, semana, manual), regras (mínimo de noites, CTA/CTD, antecedência), parcelamento, formato monetário, iCal (gerar e ler), parâmetros de pedido |
| Integração | `npm run test:integracao` | D1 local real: reservas, conflitos, **20 compras simultâneas → 1 reserva**, expiração, alteração de datas, cancelamento x confirmação concorrentes, bloqueios; pagamentos (aprovação, duplicidade de aviso, valor ou conta divergente, pagamento tardio, estornos idempotentes); relatórios (ocupação, ADR, RevPAR); **todo SQL do código compilado contra o esquema** |
| Ponta a ponta | `npx opennextjs-cloudflare build && npm run test:e2e` | Worker real (wrangler dev) + navegador: páginas públicas, cabeçalhos de segurança, robots em modo preparação, busca → reserva → Pix simulado → confirmação → voucher, data vendida some da disponibilidade, acesso sem token negado, login, **todas as páginas do painel**, CSV com permissão, automações exigem token |
| Estática | `npm run lint`, `npm run typecheck` | ESLint (regras do Next/React) e TypeScript estrito |

O CI (`.github/workflows/ci.yml`) roda tudo isso a cada push.

## Notas

- O ponta a ponta usa um banco temporário isolado e `scripts/demo.sql`. Nenhum dado real e nenhuma cobrança real.
- Testes com credenciais `TEST-` do Mercado Pago são manuais, em homologação ([MERCADO-PAGO.md](MERCADO-PAGO.md)).
- Ainda não automatizados: testes de acessibilidade com leitor de tela e testes de carga em produção.
