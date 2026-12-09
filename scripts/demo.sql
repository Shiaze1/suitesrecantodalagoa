-- DADOS DE DEMONSTRAÇÃO — SOMENTE desenvolvimento/homologação. NUNCA aplicar em produção.
-- Uso: npx wrangler d1 execute suites-recanto-da-lagoa-db --local --file scripts/demo.sql
--      (homologação: --remote --env staging). Os nomes deixam claro que não são suítes reais;
-- preços são fictícios apenas para testar o fluxo e não representam valores comerciais.
INSERT INTO categorias_suites (nome, slug, descricao_curta, criado_em, atualizado_em)
VALUES ('Demonstração', 'demonstracao', 'Categoria fictícia para testes', datetime('now'), datetime('now'));

INSERT INTO suites (categoria_id, numero, nome, slug, descricao_curta, descricao, capacidade_max, adultos_max, criancas_max, hospedes_inclusos, preco_base, preco_hospede_adicional, preco_crianca, publica, destaque, criado_em, atualizado_em)
SELECT id, 'D1', 'Suíte Demonstração 1', 'demo-1', 'DEMONSTRAÇÃO — não é uma suíte real.', 'Cadastro fictício para testar reservas e pagamentos em ambiente de teste.', 4, 3, 2, 2, 20000, 5000, 3000, 1, 1, datetime('now'), datetime('now') FROM categorias_suites WHERE slug = 'demonstracao';
INSERT INTO suites (categoria_id, numero, nome, slug, descricao_curta, descricao, capacidade_max, adultos_max, criancas_max, hospedes_inclusos, preco_base, preco_hospede_adicional, preco_crianca, publica, destaque, criado_em, atualizado_em)
SELECT id, 'D2', 'Suíte Demonstração 2', 'demo-2', 'DEMONSTRAÇÃO — não é uma suíte real.', 'Cadastro fictício para testar reservas e pagamentos em ambiente de teste.', 2, 2, 0, 2, 18000, 0, 0, 1, 1, datetime('now'), datetime('now') FROM categorias_suites WHERE slug = 'demonstracao';

INSERT INTO config (chave, valor, atualizado_em) VALUES ('reservas', '{"vendasAbertas":true,"horaCheckin":"14:00","horaCheckout":"12:00","antecedenciaMinHoras":0}', datetime('now'))
ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor, atualizado_em = excluded.atualizado_em;
