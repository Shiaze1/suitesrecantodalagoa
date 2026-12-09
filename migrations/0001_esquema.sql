-- Suítes Recanto da Lagoa — esquema inicial de hospedagem.
-- Convenções:
--   * Valores monetários em CENTAVOS inteiros.
--   * Datas de hospedagem como data local 'AAAA-MM-DD' (fuso comercial America/Sao_Paulo), sem hora.
--   * Períodos de estadia no formato [checkin, checkout): o dia do checkout não é uma noite ocupada.
--   * Instantes (criação, pagamento, expiração) em ISO-8601 UTC.
--   * Percentuais em pontos-base (1% = 100).
-- Nenhum dado do projeto Viagens Certas é importado.


-- ---------------------------------------------------------------- Sistema
CREATE TABLE config (
  chave TEXT PRIMARY KEY,
  valor TEXT NOT NULL,
  atualizado_em TEXT
);

CREATE TABLE config_historico (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chave TEXT NOT NULL,
  valor TEXT NOT NULL,
  em TEXT NOT NULL,
  usuario_id INTEGER,
  usuario_nome TEXT
);
CREATE INDEX config_historico_chave ON config_historico(chave, id);

CREATE TABLE usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  login TEXT NOT NULL UNIQUE COLLATE NOCASE,
  email TEXT,
  papel TEXT NOT NULL CHECK (papel IN ('proprietario','administrador','financeiro','recepcao','atendimento','limpeza','manutencao')),
  permissoes_extras TEXT NOT NULL DEFAULT '[]',
  senha_salt TEXT NOT NULL,
  senha_hash TEXT NOT NULL,
  versao_sessao INTEGER NOT NULL DEFAULT 1, -- incrementar revoga todas as sessões do usuário
  ativo INTEGER NOT NULL DEFAULT 1,
  mfa_segredo TEXT,                          -- reservado para autenticação multifator
  criado_em TEXT NOT NULL,
  ultimo_acesso TEXT
);

-- Limite de tentativas genérico (login, consulta de reservas, cotações…).
CREATE TABLE limites (
  chave TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  ate INTEGER NOT NULL
);

CREATE TABLE auditoria (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  em TEXT NOT NULL,
  ator_tipo TEXT NOT NULL,
  ator_id INTEGER,
  ator_nome TEXT NOT NULL,
  acao TEXT NOT NULL,
  alvo TEXT,
  antes TEXT,
  depois TEXT,
  motivo TEXT
);
CREATE INDEX auditoria_em ON auditoria(em);
CREATE INDEX auditoria_alvo ON auditoria(alvo);

-- Execuções das automações (cron): (tarefa, janela) único torna cada rodada idempotente.
CREATE TABLE automacoes_execucoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tarefa TEXT NOT NULL,
  janela TEXT NOT NULL,
  iniciado_em TEXT NOT NULL,
  concluido_em TEXT,
  resultado TEXT,
  UNIQUE (tarefa, janela)
);

-- ---------------------------------------------------------------- Acomodações
CREATE TABLE categorias_suites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  descricao_curta TEXT NOT NULL DEFAULT '',
  descricao TEXT NOT NULL DEFAULT '',
  ordem INTEGER NOT NULL DEFAULT 0,
  ativo INTEGER NOT NULL DEFAULT 1,
  arquivada_em TEXT,
  criado_em TEXT NOT NULL,
  atualizado_em TEXT NOT NULL
);

CREATE TABLE suites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  categoria_id INTEGER NOT NULL REFERENCES categorias_suites(id),
  numero TEXT NOT NULL UNIQUE,                 -- identificação física (ex.: "01")
  nome TEXT NOT NULL,                           -- nome comercial
  slug TEXT NOT NULL UNIQUE,
  descricao_curta TEXT NOT NULL DEFAULT '',
  descricao TEXT NOT NULL DEFAULT '',
  capacidade_max INTEGER NOT NULL CHECK (capacidade_max >= 1),
  adultos_max INTEGER NOT NULL CHECK (adultos_max >= 1),
  criancas_max INTEGER NOT NULL DEFAULT 0 CHECK (criancas_max >= 0),
  hospedes_inclusos INTEGER NOT NULL DEFAULT 2 CHECK (hospedes_inclusos >= 1),
  camas TEXT NOT NULL DEFAULT '',
  area_m2 REAL,
  banheiro TEXT NOT NULL DEFAULT '',
  acessibilidade TEXT NOT NULL DEFAULT '',
  regras TEXT NOT NULL DEFAULT '',
  vista TEXT NOT NULL DEFAULT '',
  localizacao_interna TEXT NOT NULL DEFAULT '',
  preco_base INTEGER NOT NULL CHECK (preco_base >= 0),
  preco_hospede_adicional INTEGER NOT NULL DEFAULT 0 CHECK (preco_hospede_adicional >= 0),
  preco_crianca INTEGER NOT NULL DEFAULT 0 CHECK (preco_crianca >= 0),
  noites_min INTEGER NOT NULL DEFAULT 1 CHECK (noites_min >= 1),
  noites_max INTEGER NOT NULL DEFAULT 30 CHECK (noites_max >= 1),
  checkin_hora TEXT,                            -- NULL = usa a política geral
  checkout_hora TEXT,
  status_operacional TEXT NOT NULL DEFAULT 'pronta'
    CHECK (status_operacional IN ('limpa','aguardando_limpeza','em_limpeza','inspecao','pronta','manutencao','interditada')),
  vendavel INTEGER NOT NULL DEFAULT 1,          -- disponível comercialmente
  publica INTEGER NOT NULL DEFAULT 0,           -- aparece no site
  reserva_direta INTEGER NOT NULL DEFAULT 1,    -- pode ser reservada pelo site
  destaque INTEGER NOT NULL DEFAULT 0,
  ordem INTEGER NOT NULL DEFAULT 0,
  capa_midia_id INTEGER,
  arquivada_em TEXT,                            -- suítes com histórico nunca são excluídas
  criado_em TEXT NOT NULL,
  atualizado_em TEXT NOT NULL
);
CREATE INDEX suites_categoria ON suites(categoria_id);

-- Preço por dia da semana (0 = domingo … 6 = sábado).
CREATE TABLE tarifas_semana (
  suite_id INTEGER NOT NULL REFERENCES suites(id) ON DELETE CASCADE,
  dia_semana INTEGER NOT NULL CHECK (dia_semana BETWEEN 0 AND 6),
  preco INTEGER NOT NULL CHECK (preco >= 0),
  PRIMARY KEY (suite_id, dia_semana)
);

CREATE TABLE comodidades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chave TEXT NOT NULL UNIQUE,
  nome TEXT NOT NULL,
  icone TEXT NOT NULL DEFAULT 'estrela',
  grupo TEXT NOT NULL DEFAULT 'suite' CHECK (grupo IN ('suite','propriedade')),
  ativo INTEGER NOT NULL DEFAULT 0,             -- nenhuma comodidade é presumida
  destaque_home INTEGER NOT NULL DEFAULT 0,
  ordem INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE suites_comodidades (
  suite_id INTEGER NOT NULL REFERENCES suites(id) ON DELETE CASCADE,
  comodidade_id INTEGER NOT NULL REFERENCES comodidades(id) ON DELETE CASCADE,
  PRIMARY KEY (suite_id, comodidade_id)
);

-- ---------------------------------------------------------------- Mídias
CREATE TABLE midias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chave TEXT NOT NULL UNIQUE,                   -- caminho no R2 (site/, suites/, galeria/, banners/, regiao/, videos/)
  tipo TEXT NOT NULL CHECK (tipo IN ('imagem','video')),
  mime TEXT NOT NULL,
  tamanho INTEGER NOT NULL,
  largura INTEGER,
  altura INTEGER,
  titulo TEXT NOT NULL DEFAULT '',
  legenda TEXT NOT NULL DEFAULT '',
  alt TEXT NOT NULL DEFAULT '',
  credito TEXT NOT NULL DEFAULT '',
  categoria TEXT NOT NULL DEFAULT 'geral',      -- suites, externas, comuns, regiao, institucional…
  ilustrativa INTEGER NOT NULL DEFAULT 0,       -- 1 = não é foto real do estabelecimento (exibe aviso)
  galeria INTEGER NOT NULL DEFAULT 0,           -- aparece na galeria pública
  ordem INTEGER NOT NULL DEFAULT 0,
  poster_midia_id INTEGER REFERENCES midias(id),
  status TEXT NOT NULL DEFAULT 'pronta' CHECK (status IN ('enviando','pronta')),
  criado_em TEXT NOT NULL,
  criado_por TEXT
);

CREATE TABLE suites_midias (
  suite_id INTEGER NOT NULL REFERENCES suites(id) ON DELETE CASCADE,
  midia_id INTEGER NOT NULL REFERENCES midias(id),
  ordem INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (suite_id, midia_id)
);

-- ---------------------------------------------------------------- Hóspedes
CREATE TABLE hospedes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  email TEXT,
  telefone TEXT,
  whatsapp TEXT,
  documento_tipo TEXT CHECK (documento_tipo IN ('cpf','passaporte','rg','outro')),
  documento TEXT,
  nacionalidade TEXT,
  preferencias TEXT NOT NULL DEFAULT '',
  observacoes TEXT NOT NULL DEFAULT '',
  consentimento_marketing INTEGER NOT NULL DEFAULT 0,
  consentimento_em TEXT,
  anonimizado_em TEXT,
  criado_em TEXT NOT NULL,
  atualizado_em TEXT NOT NULL
);
CREATE INDEX hospedes_email ON hospedes(email);
CREATE INDEX hospedes_documento ON hospedes(documento);
CREATE INDEX hospedes_nome ON hospedes(nome);

-- ---------------------------------------------------------------- Canais e políticas
CREATE TABLE canais_reserva (
  id TEXT PRIMARY KEY,                          -- site, whatsapp, booking…
  nome TEXT NOT NULL,
  externo INTEGER NOT NULL DEFAULT 0,
  comissao_bps INTEGER NOT NULL DEFAULT 0,
  ativo INTEGER NOT NULL DEFAULT 1,
  ical_url TEXT,                                -- importação iCal (opcional)
  ical_suite_id INTEGER REFERENCES suites(id),
  ical_ultima_sync TEXT,
  ical_erro TEXT
);

CREATE TABLE politicas_versoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,                           -- cancelamento, regras, privacidade, termos, pagamento…
  versao INTEGER NOT NULL,
  titulo TEXT NOT NULL,
  conteudo TEXT NOT NULL,
  dados TEXT NOT NULL DEFAULT '{}',             -- parâmetros estruturados (ex.: prazos de reembolso)
  status TEXT NOT NULL CHECK (status IN ('rascunho','publicada','substituida')),
  criado_em TEXT NOT NULL,
  publicada_em TEXT,
  aprovada_por TEXT,
  UNIQUE (slug, versao)
);
CREATE UNIQUE INDEX politicas_publicada ON politicas_versoes(slug) WHERE status = 'publicada';

-- ---------------------------------------------------------------- Reservas
CREATE TABLE reservas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT NOT NULL UNIQUE,                  -- aleatório (alta entropia), nunca sequencial
  hospede_id INTEGER NOT NULL REFERENCES hospedes(id),
  checkin TEXT NOT NULL,
  checkout TEXT NOT NULL,
  noites INTEGER NOT NULL CHECK (noites >= 1),
  adultos INTEGER NOT NULL CHECK (adultos >= 1),
  criancas INTEGER NOT NULL DEFAULT 0,
  idades_criancas TEXT NOT NULL DEFAULT '[]',
  -- Estados independentes (nunca um único status para tudo):
  status_reserva TEXT NOT NULL CHECK (status_reserva IN ('provisoria','pendente','confirmada','cancelada','expirada')),
  status_pagamento TEXT NOT NULL DEFAULT 'nao_pago'
    CHECK (status_pagamento IN ('nao_pago','parcial','pago','estornado_parcial','estornado','divergente','nao_aplicavel')),
  status_estadia TEXT NOT NULL DEFAULT 'aguardando'
    CHECK (status_estadia IN ('aguardando','hospedado','finalizada','nao_compareceu')),
  tipo TEXT NOT NULL DEFAULT 'normal' CHECK (tipo IN ('normal','cortesia','uso_proprio')),
  canal_id TEXT NOT NULL REFERENCES canais_reserva(id),
  codigo_externo TEXT,
  subtotal INTEGER NOT NULL,                    -- soma das diárias
  descontos INTEGER NOT NULL DEFAULT 0,
  taxas INTEGER NOT NULL DEFAULT 0,
  servicos INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL CHECK (total >= 0),
  valor_antecipado INTEGER NOT NULL DEFAULT 0,  -- exigido para garantir a reserva
  valor_pago INTEGER NOT NULL DEFAULT 0,        -- cache: soma dos pagamentos aprovados − estornos concluídos
  modelo_pagamento TEXT NOT NULL DEFAULT 'integral' CHECK (modelo_pagamento IN ('integral','sinal','fixo','manual')),
  cupom_codigo TEXT,
  condicoes TEXT NOT NULL,                      -- fotografia imutável das condições aceitas (JSON)
  preco_negociado_motivo TEXT,                  -- justificativa obrigatória quando o painel altera o preço
  observacoes_cliente TEXT NOT NULL DEFAULT '',
  observacoes_internas TEXT NOT NULL DEFAULT '',
  expira_em TEXT,                               -- bloqueio temporário enquanto aguarda pagamento
  criada_em TEXT NOT NULL,
  confirmada_em TEXT,
  cancelada_em TEXT,
  cancelada_por TEXT,
  motivo_cancelamento TEXT,
  criada_por TEXT,                              -- usuário do painel ou "site"
  atualizada_em TEXT NOT NULL,
  ip_hash TEXT,
  divergencia TEXT,                             -- pagamento sem disponibilidade, chargeback, valor divergente…
  CHECK (checkout > checkin)
);
CREATE INDEX reservas_periodo ON reservas(checkin, checkout);
CREATE INDEX reservas_hospede ON reservas(hospede_id);
CREATE INDEX reservas_status ON reservas(status_reserva, expira_em);
CREATE UNIQUE INDEX reservas_externo ON reservas(canal_id, codigo_externo) WHERE codigo_externo IS NOT NULL;

CREATE TABLE reservas_unidades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reserva_id INTEGER NOT NULL REFERENCES reservas(id) ON DELETE CASCADE,
  suite_id INTEGER NOT NULL REFERENCES suites(id),
  adultos INTEGER NOT NULL,
  criancas INTEGER NOT NULL DEFAULT 0,
  valor INTEGER NOT NULL,
  UNIQUE (reserva_id, suite_id)
);
CREATE INDEX reservas_unidades_suite ON reservas_unidades(suite_id);

CREATE TABLE reservas_diarias (
  reserva_id INTEGER NOT NULL REFERENCES reservas(id) ON DELETE CASCADE,
  suite_id INTEGER NOT NULL REFERENCES suites(id),
  noite TEXT NOT NULL,
  valor INTEGER NOT NULL,
  regra TEXT NOT NULL,                          -- origem do preço (manual, temporada:X, semana, base)
  PRIMARY KEY (reserva_id, suite_id, noite)
);

CREATE TABLE reservas_hospedes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reserva_id INTEGER NOT NULL REFERENCES reservas(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  documento TEXT,
  idade INTEGER,
  principal INTEGER NOT NULL DEFAULT 0
);

-- Bloqueios administrativos (manual, manutenção, interdição, uso próprio, importação externa).
CREATE TABLE bloqueios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token TEXT NOT NULL UNIQUE,                   -- gerado pela aplicação: permite referenciar o bloqueio no mesmo lote atômico
  suite_id INTEGER NOT NULL REFERENCES suites(id),
  inicio TEXT NOT NULL,
  fim TEXT NOT NULL,                            -- exclusivo, como o checkout
  tipo TEXT NOT NULL CHECK (tipo IN ('manual','manutencao','interdicao','uso_proprio','externo')),
  motivo TEXT NOT NULL DEFAULT '',
  origem_externa TEXT,                          -- canal:uid (iCal)
  criado_por TEXT,
  criado_em TEXT NOT NULL,
  removido_em TEXT,
  CHECK (fim > inicio)
);
CREATE INDEX bloqueios_suite ON bloqueios(suite_id, inicio);

-- Inventário central: UMA linha por unidade física e noite ocupada.
-- A chave primária (suite_id, noite) impede duas ocupações da mesma noite, mesmo com
-- requisições simultâneas. Toda gravação acontece em lote atômico (D1 batch = transação):
-- se qualquer noite já estiver ocupada, a reserva/bloqueio inteiro é desfeito.
CREATE TABLE ocupacao_noites (
  suite_id INTEGER NOT NULL REFERENCES suites(id),
  noite TEXT NOT NULL,
  reserva_id INTEGER REFERENCES reservas(id) ON DELETE CASCADE,
  bloqueio_id INTEGER REFERENCES bloqueios(id) ON DELETE CASCADE,
  origem TEXT NOT NULL,                         -- site, painel, externo, bloqueio…
  expira_em TEXT,                               -- preenchido só em bloqueios temporários de pagamento
  criado_em TEXT NOT NULL,
  PRIMARY KEY (suite_id, noite),
  CHECK ((reserva_id IS NULL) <> (bloqueio_id IS NULL))
);
CREATE INDEX ocupacao_reserva ON ocupacao_noites(reserva_id);
CREATE INDEX ocupacao_bloqueio ON ocupacao_noites(bloqueio_id);
CREATE INDEX ocupacao_expira ON ocupacao_noites(expira_em) WHERE expira_em IS NOT NULL;

-- ---------------------------------------------------------------- Tarifas
CREATE TABLE temporadas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('alta','baixa','feriado','evento','pacote','especial')),
  inicio TEXT NOT NULL,                         -- primeira noite
  fim TEXT NOT NULL,                            -- exclusivo (primeira noite fora)
  prioridade INTEGER NOT NULL DEFAULT 0,        -- maior vence entre temporadas sobrepostas
  modo TEXT NOT NULL CHECK (modo IN ('fixo','percentual')),
  valor INTEGER NOT NULL,                       -- fixo: centavos por noite; percentual: pontos-base sobre o preço da semana/base
  precos_semana TEXT,                           -- JSON opcional {"5": 30000, "6": 32000} (modo fixo)
  categoria_id INTEGER REFERENCES categorias_suites(id),
  suite_id INTEGER REFERENCES suites(id),
  noites_min INTEGER,
  noites_max INTEGER,
  descricao TEXT NOT NULL DEFAULT '',
  publica INTEGER NOT NULL DEFAULT 0,           -- pacotes exibidos no site
  ativo INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL,
  CHECK (fim > inicio)
);
CREATE INDEX temporadas_periodo ON temporadas(inicio, fim);

-- Preço manual para uma unidade numa noite (maior prioridade).
CREATE TABLE tarifas_diarias (
  suite_id INTEGER NOT NULL REFERENCES suites(id) ON DELETE CASCADE,
  noite TEXT NOT NULL,
  preco INTEGER NOT NULL CHECK (preco >= 0),
  motivo TEXT NOT NULL DEFAULT '',
  criado_por TEXT,
  criado_em TEXT NOT NULL,
  PRIMARY KEY (suite_id, noite)
);

-- Restrições por data (opcionalmente por unidade): fechamento de venda, chegada, saída e estadia mínima.
CREATE TABLE restricoes_datas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  data TEXT NOT NULL,
  suite_id INTEGER REFERENCES suites(id) ON DELETE CASCADE,
  fechado_venda INTEGER NOT NULL DEFAULT 0,
  fechado_chegada INTEGER NOT NULL DEFAULT 0,
  fechado_saida INTEGER NOT NULL DEFAULT 0,
  noites_min INTEGER,
  motivo TEXT NOT NULL DEFAULT ''
);
CREATE INDEX restricoes_data ON restricoes_datas(data);

CREATE TABLE regras_desconto (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('estadia_longa','antecedencia','ultima_hora')),
  parametro INTEGER NOT NULL,                   -- noites mínimas | dias de antecedência mínima | dias máximos
  percentual_bps INTEGER NOT NULL CHECK (percentual_bps BETWEEN 1 AND 9000),
  acumulavel INTEGER NOT NULL DEFAULT 0,
  ativo INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL
);

CREATE TABLE cupons (
  codigo TEXT PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('percentual','fixo')),
  valor INTEGER NOT NULL CHECK (valor > 0),    -- bps ou centavos
  limite_usos INTEGER,
  limite_por_hospede INTEGER,
  compra_de TEXT, compra_ate TEXT,
  estadia_de TEXT, estadia_ate TEXT,
  categorias TEXT NOT NULL DEFAULT '[]',
  suites TEXT NOT NULL DEFAULT '[]',
  valor_minimo INTEGER NOT NULL DEFAULT 0,
  noites_min INTEGER NOT NULL DEFAULT 1,
  acumulavel INTEGER NOT NULL DEFAULT 0,
  ativo INTEGER NOT NULL DEFAULT 1,
  descricao TEXT NOT NULL DEFAULT '',
  criado_em TEXT NOT NULL
);

CREATE TABLE usos_cupons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT NOT NULL REFERENCES cupons(codigo),
  reserva_id INTEGER NOT NULL UNIQUE REFERENCES reservas(id) ON DELETE CASCADE,
  hospede_id INTEGER NOT NULL,
  valor INTEGER NOT NULL,
  em TEXT NOT NULL
);
CREATE INDEX usos_cupons_codigo ON usos_cupons(codigo);

CREATE TABLE servicos_adicionais (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  descricao TEXT NOT NULL DEFAULT '',
  preco INTEGER NOT NULL CHECK (preco >= 0),
  cobranca TEXT NOT NULL CHECK (cobranca IN ('reserva','pessoa','diaria','quantidade')),
  max_quantidade INTEGER NOT NULL DEFAULT 1,
  regras TEXT NOT NULL DEFAULT '',
  publico INTEGER NOT NULL DEFAULT 0,
  ativo INTEGER NOT NULL DEFAULT 0,            -- desativado até cadastro real
  ordem INTEGER NOT NULL DEFAULT 0,
  criado_em TEXT NOT NULL
);

CREATE TABLE reservas_servicos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reserva_id INTEGER NOT NULL REFERENCES reservas(id) ON DELETE CASCADE,
  servico_id INTEGER REFERENCES servicos_adicionais(id),
  tipo TEXT NOT NULL DEFAULT 'servico' CHECK (tipo IN ('servico','consumo','ajuste')),
  nome TEXT NOT NULL,
  quantidade INTEGER NOT NULL DEFAULT 1,
  preco_unitario INTEGER NOT NULL,
  total INTEGER NOT NULL,
  registrado_por TEXT,
  criado_em TEXT NOT NULL
);

-- ---------------------------------------------------------------- Pagamentos
-- Uma reserva pode ter vários pagamentos (sinal, saldo, manual, tentativas recusadas…).
CREATE TABLE pagamentos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reserva_id INTEGER NOT NULL REFERENCES reservas(id),
  referencia TEXT NOT NULL UNIQUE,              -- SRL-{codigo}-{n}: external_reference no provedor
  provedor TEXT NOT NULL CHECK (provedor IN ('mercadopago','manual','simulado')),
  metodo TEXT NOT NULL CHECK (metodo IN ('pix','cartao','boleto','dinheiro','pix_direto','maquininha','transferencia','outro')),
  finalidade TEXT NOT NULL DEFAULT 'antecipado' CHECK (finalidade IN ('antecipado','saldo','extra')),
  provedor_id TEXT,                             -- id do pagamento (ou pref:<id> no Checkout Pro)
  status TEXT NOT NULL CHECK (status IN ('pendente','aprovado','recusado','cancelado','expirado','estornado','estornado_parcial','contestado')),
  valor INTEGER NOT NULL CHECK (valor > 0),     -- valor cobrado (sem juros de parcelamento)
  valor_recebido INTEGER NOT NULL DEFAULT 0,    -- confirmado pelo provedor
  valor_estornado INTEGER NOT NULL DEFAULT 0,
  taxa_provedor INTEGER,                        -- quando informada pelo provedor
  parcelas INTEGER NOT NULL DEFAULT 1,
  juros INTEGER NOT NULL DEFAULT 0,
  moeda TEXT NOT NULL DEFAULT 'BRL',
  pix_copia_cola TEXT,
  url_pagamento TEXT,
  expira_em TEXT,
  pago_em TEXT,
  registrado_por TEXT,
  observacao TEXT NOT NULL DEFAULT '',
  criado_em TEXT NOT NULL,
  atualizado_em TEXT NOT NULL
);
CREATE INDEX pagamentos_reserva ON pagamentos(reserva_id);
CREATE INDEX pagamentos_provedor ON pagamentos(provedor_id);

CREATE TABLE eventos_pagamento (
  id TEXT PRIMARY KEY,
  provedor TEXT NOT NULL,
  evento TEXT NOT NULL,
  provedor_pagamento_id TEXT,
  recebido_em TEXT NOT NULL,
  processado_em TEXT,
  resultado TEXT
);
CREATE INDEX eventos_pagamento_id ON eventos_pagamento(provedor_pagamento_id);

CREATE TABLE estornos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pagamento_id INTEGER NOT NULL REFERENCES pagamentos(id),
  reserva_id INTEGER NOT NULL REFERENCES reservas(id),
  valor INTEGER NOT NULL CHECK (valor > 0),
  status TEXT NOT NULL CHECK (status IN ('solicitado','concluido','falhou','manual')),
  chave TEXT NOT NULL UNIQUE,                   -- idempotência: impede dois estornos iguais simultâneos
  motivo TEXT NOT NULL DEFAULT '',
  erro TEXT,
  solicitado_por TEXT,
  criado_em TEXT NOT NULL,
  concluido_em TEXT
);
CREATE INDEX estornos_pagamento ON estornos(pagamento_id);

-- ---------------------------------------------------------------- Operação
CREATE TABLE checkins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reserva_id INTEGER NOT NULL UNIQUE REFERENCES reservas(id),
  em TEXT NOT NULL,
  usuario TEXT NOT NULL,
  documento_conferido INTEGER NOT NULL DEFAULT 0,
  hospedes_confirmados INTEGER NOT NULL,
  observacoes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE checkouts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reserva_id INTEGER NOT NULL UNIQUE REFERENCES reservas(id),
  em TEXT NOT NULL,
  usuario TEXT NOT NULL,
  pendencias TEXT NOT NULL DEFAULT '',
  observacoes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE tarefas_limpeza (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  suite_id INTEGER NOT NULL REFERENCES suites(id),
  reserva_id INTEGER REFERENCES reservas(id),
  tipo TEXT NOT NULL DEFAULT 'limpeza' CHECK (tipo IN ('limpeza','inspecao','arrumacao')),
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','em_andamento','inspecao','concluida','cancelada')),
  prioridade TEXT NOT NULL DEFAULT 'normal' CHECK (prioridade IN ('baixa','normal','alta','urgente')),
  responsavel_id INTEGER REFERENCES usuarios(id),
  prazo TEXT,
  iniciada_em TEXT,
  concluida_em TEXT,
  observacoes TEXT NOT NULL DEFAULT '',
  foto_chave TEXT,
  criado_em TEXT NOT NULL
);
CREATE UNIQUE INDEX tarefas_limpeza_reserva ON tarefas_limpeza(reserva_id, suite_id, tipo) WHERE reserva_id IS NOT NULL;
CREATE INDEX tarefas_limpeza_status ON tarefas_limpeza(status);

CREATE TABLE manutencoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  suite_id INTEGER NOT NULL REFERENCES suites(id),
  titulo TEXT NOT NULL,
  descricao TEXT NOT NULL DEFAULT '',
  prioridade TEXT NOT NULL DEFAULT 'normal' CHECK (prioridade IN ('baixa','normal','alta','urgente')),
  status TEXT NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta','em_andamento','concluida','cancelada')),
  inicio TEXT,
  fim TEXT,
  bloqueio_id INTEGER REFERENCES bloqueios(id),
  responsavel_id INTEGER REFERENCES usuarios(id),
  custo INTEGER,
  foto_chave TEXT,
  criado_por TEXT,
  criado_em TEXT NOT NULL,
  concluida_em TEXT
);

-- ---------------------------------------------------------------- Financeiro
CREATE TABLE despesas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  data TEXT NOT NULL,
  categoria TEXT NOT NULL CHECK (categoria IN ('limpeza','manutencao','energia','agua','internet','produtos','servicos','marketing','comissoes','outros')),
  descricao TEXT NOT NULL,
  valor INTEGER NOT NULL CHECK (valor > 0),
  suite_id INTEGER REFERENCES suites(id),
  forma TEXT NOT NULL DEFAULT '',
  comprovante_chave TEXT,                       -- documentos-privados/ (nunca público)
  criado_por TEXT,
  criado_em TEXT NOT NULL,
  cancelada_em TEXT
);
CREATE INDEX despesas_data ON despesas(data);

-- ---------------------------------------------------------------- Comunicação
CREATE TABLE notificacoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chave TEXT NOT NULL UNIQUE,                   -- idempotência: tipo:reserva:… (nunca envia duas vezes)
  tipo TEXT NOT NULL,
  reserva_id INTEGER REFERENCES reservas(id),
  canal TEXT NOT NULL DEFAULT 'email',
  destinatario TEXT NOT NULL,
  assunto TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pendente','enviado','falhou','ignorado')),
  erro TEXT,
  tentativas INTEGER NOT NULL DEFAULT 0,
  criado_em TEXT NOT NULL,
  enviado_em TEXT
);
CREATE INDEX notificacoes_reserva ON notificacoes(reserva_id);

-- ---------------------------------------------------------------- Conteúdo do site
CREATE TABLE depoimentos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  origem TEXT NOT NULL DEFAULT '',              -- cidade ou canal
  texto TEXT NOT NULL,
  nota INTEGER CHECK (nota BETWEEN 1 AND 5),
  data TEXT,
  autorizado INTEGER NOT NULL DEFAULT 0,        -- só aparece com autorização registrada
  publico INTEGER NOT NULL DEFAULT 0,
  ordem INTEGER NOT NULL DEFAULT 0,
  criado_em TEXT NOT NULL
);

CREATE TABLE pontos_regiao (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'turismo',         -- praia, lagoa, restaurante, comercio, turismo
  descricao TEXT NOT NULL DEFAULT '',
  distancia_km REAL,
  tempo_min INTEGER,
  link TEXT,
  midia_id INTEGER REFERENCES midias(id),
  verificado INTEGER NOT NULL DEFAULT 0,        -- só publica depois de verificado
  publico INTEGER NOT NULL DEFAULT 0,
  ordem INTEGER NOT NULL DEFAULT 0,
  criado_em TEXT NOT NULL
);

-- Links privados de exportação iCal (o token só existe em hash).
CREATE TABLE links_ical (
  token_hash TEXT PRIMARY KEY,
  suite_id INTEGER NOT NULL REFERENCES suites(id),
  descricao TEXT NOT NULL DEFAULT '',
  criado_em TEXT NOT NULL,
  revogado_em TEXT
);

CREATE TABLE ical_eventos (
  canal_id TEXT NOT NULL REFERENCES canais_reserva(id),
  uid TEXT NOT NULL,
  suite_id INTEGER NOT NULL REFERENCES suites(id),
  inicio TEXT NOT NULL,
  fim TEXT NOT NULL,
  bloqueio_id INTEGER REFERENCES bloqueios(id),
  conflito TEXT,
  visto_em TEXT NOT NULL,
  PRIMARY KEY (canal_id, uid)
);
