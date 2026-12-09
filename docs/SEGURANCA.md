# Segurança e LGPD

## Controles

| Ameaça | Controle |
|---|---|
| Overbooking / corrida | PK `(suite_id, noite)` + `db.batch()` atômico; teste com 20 compras simultâneas |
| Preço adulterado no navegador | Servidor recalcula tudo; `total_visto` só serve para pedir reconfirmação |
| Pagamento forjado | Webhook com HMAC em tempo constante + **consulta à API**; validação de valor, moeda, referência e conta recebedora; idempotência por evento |
| Estorno duplicado | Chave única por estorno; conferência do saldo no provedor |
| Cobrança em modo simulado em produção | Impossível: produção exige `mercadopago` + `APP_USR-` + `PAYMENT_MODE=producao` + `ENDERECO_SITE`; senão bloqueia |
| Força bruta (login, consulta de reserva, reserva em massa) | Limites em D1: login 8/15 min, consulta 10/15 min, reservas 8/h por IP (IP guardado só como impressão HMAC) |
| Sessão roubada | Cookie `httpOnly`, `SameSite=Lax`, `Secure` fora de dev, assinado com HMAC, 12 h; trocar senha, papel ou desativar revoga todas as sessões |
| Senhas | PBKDF2-SHA256 (100 mil iterações, máximo dos Workers), sal individual, senha forte (10+ caracteres, letras e números) |
| Acesso indevido a reservas | Códigos aleatórios (~49 bits); link com token HMAC; consulta por código + e-mail com limite |
| Escalada de privilégio | Permissão verificada em cada página e cada ação no servidor; não é possível alterar o próprio papel; sempre um proprietário ativo |
| CSRF | Server Actions do Next (verificação de origem); upload exige mesma origem |
| XSS / injeção em e-mails | React escapa por padrão; modelos de e-mail aceitam só variáveis listadas e escapam tudo; CSP restritiva |
| Injeção SQL | Somente consultas parametrizadas; teste compila todo SQL |
| Injeção em planilhas (CSV) | Células que começam com `= + - @` são prefixadas |
| SSRF (iCal) | https, domínio público, sem IP, sem redirecionamento, 1 MB, 10 s |
| Upload malicioso | Tipo conferido pelos bytes iniciais; extensões fixas; documentos privados só com permissão e auditados |
| Clickjacking | `X-Frame-Options: SAMEORIGIN` e `frame-ancestors 'self'` |
| Indexação do painel | `noindex` e `no-store` em `/admin` |
| Rastreabilidade | Auditoria de ações (quem, quando, antes e depois); visualização de documentos e exportações auditadas |
| Mistura com outro projeto | Guarda de recursos; credenciais próprias; nenhum dado importado |

## Segredos

- Somente nos segredos do Cloudflare (ou `.dev.vars` local, ignorado pelo git). O CI procura credenciais versionadas.
- As chaves de assinatura de sessão e de links são geradas aleatoriamente na instalação e guardadas no D1 (`config`, chaves `segredo:*`). Quem lê o banco pode forjar sessões, então o acesso à conta Cloudflare deve ser restrito e protegido com 2FA. Evolução possível: mover para segredos do Worker.
- O repositório está **público** no GitHub, embora o pedido original peça repositório privado. **Recomenda-se torná-lo privado** (pendência do proprietário).

## LGPD

- Dados mínimos do hóspede: nome, e-mail, telefone; documento opcional.
- Consentimento de marketing separado e opcional.
- Exportação dos dados do hóspede (JSON) e **anonimização** no painel, ambas auditadas.
- Documentos privados fora do acesso público, servidos só com permissão.
- Campo do encarregado de dados (DPO) em Dados do site.
- Sem rastreamento de terceiros: GA e Pixel não são carregados até haver banner de consentimento.
- Retenção: a automação diária apaga contadores de tentativas vencidos e registros de automação com mais de 90 dias. O prazo de guarda de dados fiscais e de reservas deve ser definido com o contador e registrado na política de privacidade.

## Limitações conhecidas

- Sem autenticação em dois fatores no painel (campo reservado no banco).
- Sem banner de consentimento de cookies (necessário antes de ativar analytics).
- Sem WAF/limite de requisições do Cloudflare configurado; recomendado ativar as regras gratuitas.
