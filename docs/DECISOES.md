# Decisões técnicas

| # | Decisão | Motivo |
|---|---|---|
| 1 | Reaproveitar a base técnica do projeto de passagens (Next 16 + OpenNext + D1 + R2, autenticação, auditoria, temas, e-mail, Mercado Pago), **sem** sua lógica de negócio | Pedido explícito: não reconstruir do zero. A base já resolvia infraestrutura, segurança de sessão e integração com o provedor. Tudo ligado a viagens, poltronas e operadoras foi removido (veja a MATRIZ-AUDITORIA) |
| 2 | Inventário por noite com PK `(suite_id, noite)` | A garantia contra overbooking fica no banco, não em verificação prévia sujeita a corrida |
| 3 | Gravações críticas em `db.batch()` | No D1, o batch é transacional; não há `BEGIN/COMMIT` interativo |
| 4 | Expiração de reservas pendentes dentro do próprio lote de reserva | O overbooking e a liberação de datas não dependem do cron |
| 5 | Estados separados para reserva, pagamento, estadia e suíte | Evita estados ambíguos ("pago mas cancelado", "hospedado sem pagamento") |
| 6 | Dinheiro em centavos inteiros; percentuais em pontos-base | Sem erros de ponto flutuante |
| 7 | Datas locais `YYYY-MM-DD` no fuso comercial; período `[checkin, checkout)` | A saída de um hóspede não conflita com a entrada do próximo |
| 8 | Instantâneo (`condicoes`) das regras aceitas em cada reserva | Mudanças de preço e política não alteram reservas já feitas |
| 9 | Produção **nunca** usa pagamento simulado; configuração ausente bloqueia cobranças | Exigência do proprietário: falha fechada |
| 10 | Webhook nunca é confiado: o pagamento é sempre consultado na API; assinatura HMAC conferida em tempo constante | Avisos podem ser forjados ou chegar fora de ordem |
| 11 | Conta recebedora (`MERCADOPAGO_CONTA_ID`) validada em cada pagamento | Impede confirmar reserva com pagamento feito para outra conta |
| 12 | Checkout Pro para cartão (sem coletar dados de cartão no site) | Escopo PCI mínimo |
| 13 | Boleto desativado por padrão | A compensação lenta não combina com bloqueio de datas por minutos |
| 14 | Sem integração "oficial" com Booking/Airbnb; apenas iCal e lançamento manual | Não há credenciamento; o iCal tem atraso, então conflitos são exibidos e nunca sobrescrevem reservas |
| 15 | Nenhum conteúdo comercial inventado: comodidades desativadas, sem suítes, preços, depoimentos ou fotos | Exigência do proprietário; tudo configurável e marcado como pendente |
| 16 | Imagem não real precisa ser marcada como "ilustrativa" (aviso visível) | Transparência |
| 17 | Instagram por curadoria manual | Sem raspagem nem uso de API não autorizada |
| 18 | Mídias no R2 com envio em partes (≤ 8 MB) e verificação do tipo real (bytes iniciais) | Limite de corpo do Worker e proteção contra arquivos disfarçados |
| 19 | Tokens de iCal e de acesso guardados só como hash | Vazamento do banco não expõe links válidos |
| 20 | Aparência com rascunho, prévia, publicação e histórico | Evita quebrar o site em produção com uma alteração |
| 21 | Painel com tema neutro fixo | Legibilidade independente do tema do site |
| 22 | Testes de integração contra o D1 real local (Miniflare) | O mesmo motor de produção, com restrições e transações reais |
| 23 | Teste que compila todo SQL do código contra o esquema | Pega colunas e tabelas erradas em ações não cobertas por outros testes |
| 24 | Deploy somente manual, com confirmação explícita para produção | Nada vai ao ar sem autorização |
| 25 | Sem domínio presumido: em produção, `ENDERECO_SITE` é obrigatório para cobranças e links | Nenhum domínio foi registrado |
