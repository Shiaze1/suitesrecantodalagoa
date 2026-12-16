# Integrações

| Integração | Situação | Como ativar |
|---|---|---|
| Mercado Pago (Pix, cartão, boleto opcional) | Implementada; simulada fora de produção sem credenciais | [MERCADO-PAGO.md](MERCADO-PAGO.md) |
| E-mail transacional (Resend) | Implementada; sem chave, nada é enviado e o painel mostra "falhou: não configurado" | Segredos `RESEND_API_KEY` e `EMAIL_REMETENTE` (domínio verificado no Resend) |
| iCal exportação | Implementada: um link por suíte, só noites ocupadas, sem dados pessoais | Painel → Canais → Gerar link |
| iCal importação | Implementada: proteção SSRF (https, domínio público, sem IP, sem redirecionamento, 1 MB, 10 s); conflitos registrados, nunca sobrescritos | Painel → Canais → URL do calendário do parceiro + suíte |
| Booking.com / Airbnb | **Sem integração oficial.** Somente iCal e lançamento manual | — |
| WhatsApp | Link `wa.me` com mensagem padrão (sem API) | Painel → Dados do site → WhatsApp |
| Instagram | Link do perfil e publicações por **curadoria manual** (imagem enviada + link). Sem raspagem | Painel → Aparência → Instagram |
| Google Maps / Waze | Links de rota a partir do endereço ou das coordenadas | Painel → Dados do site |
| Google Analytics / Meta Pixel | IDs guardados, mas **os scripts não são carregados** nesta versão: nenhum rastreamento sem banner de consentimento (LGPD) | Pendência: implementar o banner de consentimento antes de ativar |
| Emissão fiscal | **Não implementada** (fora do escopo; não se afirma integração fiscal) | — |

## Variáveis de e-mail

- `RESEND_API_KEY`: segredo.
- `EMAIL_REMETENTE`: por exemplo, `Suítes Recanto da Lagoa <reservas@dominio-oficial>`. O domínio precisa estar verificado (SPF/DKIM).

Os modelos são editáveis em Painel → Notificações, com variáveis validadas e conteúdo sempre escapado. Cada envio é idempotente (`notificacoes.chave`).
