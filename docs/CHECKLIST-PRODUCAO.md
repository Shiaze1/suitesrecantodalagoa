# Checklist de produção

Só abra vendas com **todos** os itens obrigatórios marcados. Faça o roteiro primeiro em homologação.

## Obrigatórios: infraestrutura

- [ ] Autorização do proprietário para criar recursos e publicar
- [ ] Repositório privado
- [ ] D1, R2 e Worker de produção criados na conta da Suítes Recanto da Lagoa; `database_id` preenchido; `npm run guarda -- --env production --confirmar-producao` OK
- [ ] Domínio registrado pelo proprietário, conectado ao Worker, com HTTPS ativo
- [ ] `ENDERECO_SITE` = domínio oficial
- [ ] Ambiente `production` no GitHub com revisores obrigatórios
- [ ] Backup / Time Travel conferido

## Obrigatórios: pagamentos

- [ ] `PAGAMENTO_PROVEDOR=mercadopago`, `PAYMENT_MODE=producao`, token `APP_USR-` **da conta da Suítes Recanto da Lagoa**
- [ ] `MERCADOPAGO_WEBHOOK_SECRET` e `MERCADOPAGO_CONTA_ID` definidos
- [ ] Webhook cadastrado no MP para `/api/webhooks/mercadopago` (evento Pagamentos)
- [ ] Painel → Integrações: tudo ✅
- [ ] Parcelas e juros do painel **iguais** às condições da conta MP
- [ ] Chave Pix cadastrada na conta MP
- [ ] Teste real de baixo valor **autorizado pelo proprietário**, com estorno em seguida

## Obrigatórios: operação e conteúdo

- [ ] Primeiro usuário criado, senha trocada, segredo `ADMIN_SENHA` removido; um usuário por pessoa
- [ ] Dados do estabelecimento reais (nome, contatos, endereço; CNPJ e Cadastur se houver)
- [ ] Suítes reais com capacidade, preço base e fotos reais (ou marcadas como ilustrativas)
- [ ] Comodidades: só as existentes estão ativas
- [ ] Horários de entrada e saída definidos
- [ ] Modelo de pagamento definido (integral, sinal, fixo ou manual)
- [ ] Políticas publicadas: cancelamento, regras da casa, pagamento, privacidade, termos (revisão jurídica recomendada)
- [ ] E-mail (Resend) com domínio verificado; e-mail de teste recebido
- [ ] Modelos de mensagem revisados
- [ ] Aparência revisada na prévia e publicada
- [ ] Teste completo em homologação: reserva → pagamento → voucher → check-in → check-out → limpeza → relatório
- [ ] Teste de cancelamento e estorno em homologação
- [ ] Dados de demonstração **ausentes** em produção (`scripts/demo.sql` nunca aplicado)

## Abertura

- [ ] Configurações → "Vendas pelo site abertas"
- [ ] Dados do site → "Publicar site"
- [ ] Search Console verificado (opcional)

## Recomendados

- [ ] Regras gratuitas de WAF/limite de requisições no Cloudflare
- [ ] 2FA em todas as contas: Cloudflare, Mercado Pago, GitHub, Resend, registro do domínio
- [ ] Banner de consentimento antes de ativar Analytics ou Pixel
- [ ] Rotina semanal: conferir divergências no Financeiro e conflitos de iCal em Canais
