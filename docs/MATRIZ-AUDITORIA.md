# Matriz de auditoria: base reaproveitada → Suítes Recanto da Lagoa

Base auditada: o projeto de venda de passagens (repositório QUIOSQUE, pasta `passagens`), usado **somente para leitura**. Nada foi alterado nele. Não foram copiados: `.git`, `node_modules`, `.next`, `.open-next`, `.wrangler`, bancos locais, `backup.sql`, logs, `.dev.vars` ou qualquer credencial. Nenhum dado de clientes, reservas, passagens, passageiros, finanças, sessões ou senhas foi importado; o banco novo começa vazio, a partir de migrações próprias.

Legenda: **R** reaproveitado com adaptação · **N** novo · **X** descartado (domínio de transporte).

## Infraestrutura e plataforma

| Item da base | Destino | Decisão |
|---|---|---|
| Next.js App Router + OpenNext + `worker.ts` | `worker.ts`, `next.config.ts` | R: cron reescrito para automações idempotentes; redirecionamento de `*.workers.dev`; cabeçalhos de segurança e CSP |
| `wrangler.jsonc` (worker, D1, R2 da base) | `wrangler.jsonc` | R: **nomes e IDs novos** (`suites-recanto-da-lagoa*`); a guarda `scripts/guarda-recursos.mjs` bloqueia recursos da base |
| 19 migrações da base | `migrations/0001`–`0002` | N: esquema de hospedagem escrito do zero; nenhuma tabela de viagem, poltrona ou embarque |
| ESLint, TypeScript, Tailwind | idem | R |

## Bibliotecas (`src/lib`)

| Base | Destino | Decisão |
|---|---|---|
| `auth.ts` (PBKDF2, cookie HMAC, versão de sessão, limite de tentativas) | `lib/auth.ts` | R: segredos gerados por instalação, de forma atômica |
| `permissoes.ts` | `lib/permissoes.ts` | R: 7 papéis da hospedagem e permissões granulares |
| `auditoria.ts` | `lib/auditoria.ts` | R |
| `email.ts` (Resend) | `lib/email.ts` | R: remetente próprio e obrigatório |
| `temas.ts`, `aparencia.ts`, `banners.ts` (rascunho/publicação) | `lib/temas.ts`, `lib/aparencia.ts` | R: 5 temas de hospitalidade, verificação de contraste, seções da home, histórico e prévia |
| `imagens.ts` (R2 + verificação de bytes) | `lib/midias.ts`, `api/midias/upload` | R: central de mídias com vídeo, envio em partes e documentos privados |
| `pagamento.ts`, `avisos.ts`, `recebimento.ts` | `lib/pagamento.ts`, `lib/financeiro.ts`, `motor/pagamentos.ts` | R: Mercado Pago (Pix/Checkout Pro), validação de conta recebedora, vários pagamentos por reserva, estornos idempotentes, pagamento tardio que **readquire noites** (em vez de poltronas) |
| `parcelamento.ts`, `format.ts`, `cpf.ts`, `extenso.ts` | idem | R |
| `cupons.ts`, `desconto.ts` | `hospedagem/tarifas.ts` | R: regras reescritas (noites, estadia, acumulação) |
| `ajuda.ts`, `textos-legais.ts` | `(site)/ajuda`, `politicas_versoes` | R: políticas **versionadas**, com a versão aceita guardada na reserva; sem texto legal presumido |
| `alertas.ts` | `lib/painel.ts` | R: pendências e resumo do dia da hospedagem |
| `lembretes.ts` | `lib/automacoes.ts` | R: lembretes de entrada e saída e avaliação, idempotentes |
| `relatorio.ts` | `motor/relatorios.ts` | N: ocupação, ADR, RevPAR, canal, suíte, caixa |
| `mapa.ts` (links de mapa de terminal) | `lib/contato.ts` | R: rotas para a propriedade |
| `viagens.ts`, `quorum.ts`, `juntar.ts`, `layout.ts` (mapa de poltronas), `bilhete.ts`, `preco-sugerido.ts` (trechos), `parceiros.ts` (operadoras e vendedores), `cancelamento.ts` (Lei 11.975/2009, transporte) | — | **X**: domínio de transporte, sem equivalente |
| — | `hospedagem/*` (datas, tarifas, regras, config) | N: motor puro de hospedagem |
| — | `motor/inventario.ts`, `reservas.ts`, `bloqueios.ts`, `cotacao.ts`, `catalogo.ts`, `ical.ts` | N: inventário por noite, antioverbooking, iCal |

## Rotas

| Base | Suítes Recanto da Lagoa | Decisão |
|---|---|---|
| `(site)` busca de viagens, assentos, compra | `(site)` busca de datas, suítes, reserva, pagamento, voucher, minhas reservas | N/R |
| `embarque` (validação de bilhete) | `admin/recepcao` (check-in/out) | X/N |
| `parceiro` (portal de operadoras) | — | X |
| `admin` (viagens, frota, rotas) | `admin` PMS completo (30 telas) | N |
| `api` (webhook, cron) | `api/webhooks/mercadopago`, `api/automacoes`, `api/ical`, `api/midias/upload` | R/N |

## Verificações executadas

- Busca por termos do domínio de transporte (`ônibus`, `poltrona`, `frota`, `embarque`, `motorista`, `passageiro`, `bilhete`, `partida`, `quórum`, operadoras, marcas) em `src`, `tests`, `migrations` e `scripts`: **nenhuma ocorrência de lógica**. As únicas menções ao projeto base estão na guarda de recursos e nos comentários de isolamento.
- Busca por credenciais versionadas (tokens `APP_USR-`, `TEST-`, `re_`, `.dev.vars`, `.env`, `backup.sql`, `.sqlite`): **nenhuma**; repetida a cada execução do CI.
- `scripts/guarda-recursos.mjs` roda antes de qualquer deploy.
