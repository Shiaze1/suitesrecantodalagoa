-- Dados estruturais padrão (válidos em produção). Nada aqui é uma suíte, preço, cliente ou reserva.

-- Canais de venda. A integração com OTAs é manual (lançamento no painel) ou por iCal;
-- não há integração oficial com Booking.com/Airbnb.
INSERT INTO canais_reserva (id, nome, externo, comissao_bps, ativo) VALUES
  ('site', 'Site (reserva direta)', 0, 0, 1),
  ('painel', 'Lançamento no painel', 0, 0, 1),
  ('whatsapp', 'WhatsApp', 0, 0, 1),
  ('instagram', 'Instagram', 0, 0, 1),
  ('telefone', 'Telefone', 0, 0, 1),
  ('presencial', 'Presencial / balcão', 0, 0, 1),
  ('indicacao', 'Indicação', 0, 0, 1),
  ('booking', 'Booking.com', 1, 0, 1),
  ('airbnb', 'Airbnb', 1, 0, 1),
  ('outro', 'Outro parceiro', 1, 0, 1);

-- Catálogo de comodidades possíveis: todas DESATIVADAS. O proprietário liga apenas as reais.
INSERT INTO comodidades (chave, nome, icone, grupo, ativo, ordem) VALUES
  ('wifi', 'Wi-Fi', 'wifi', 'suite', 0, 1),
  ('ar', 'Ar-condicionado', 'floco', 'suite', 0, 2),
  ('estacionamento', 'Estacionamento', 'carro', 'propriedade', 0, 3),
  ('frigobar', 'Frigobar', 'geladeira', 'suite', 0, 4),
  ('tv', 'Televisão', 'tv', 'suite', 0, 5),
  ('banheiro', 'Banheiro privativo', 'chuveiro', 'suite', 0, 6),
  ('cozinha', 'Cozinha', 'panela', 'suite', 0, 7),
  ('piscina', 'Piscina', 'ondas', 'propriedade', 0, 8),
  ('area-externa', 'Área externa', 'arvore', 'propriedade', 0, 9),
  ('vista-lagoa', 'Vista para a lagoa', 'lagoa', 'suite', 0, 10),
  ('cafe', 'Café da manhã', 'xicara', 'propriedade', 0, 11),
  ('roupa-cama', 'Roupas de cama', 'cama', 'suite', 0, 12),
  ('toalhas', 'Toalhas', 'toalha', 'suite', 0, 13),
  ('acessibilidade', 'Acessibilidade', 'acessivel', 'propriedade', 0, 14),
  ('pet', 'Aceita animais', 'pata', 'propriedade', 0, 15);
