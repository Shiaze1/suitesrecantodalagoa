-- Meta (Pixel + API de Conversões). Só guarda dados de quem ACEITOU os cookies de medição.
-- meta_rastreio: identificadores do navegador no momento da reserva, para o evento enviado pelo
-- servidor (Purchase via Pix/webhook) casar com o do navegador. Apagado depois do envio do Purchase.
CREATE TABLE IF NOT EXISTS meta_rastreio (
  reserva_id INTEGER PRIMARY KEY REFERENCES reservas(id) ON DELETE CASCADE,
  fbp TEXT,
  fbc TEXT,
  ip TEXT,
  ua TEXT,
  url TEXT,
  criado_em TEXT NOT NULL
);

-- meta_envios: registro dos eventos enviados pelo servidor (idempotência; nunca guarda o token).
CREATE TABLE IF NOT EXISTS meta_envios (
  event_id TEXT PRIMARY KEY,
  evento TEXT NOT NULL,
  reserva_id INTEGER,
  status TEXT NOT NULL,
  detalhe TEXT,
  em TEXT NOT NULL
);
