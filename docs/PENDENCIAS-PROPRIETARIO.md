# Pendências do proprietário

Nada abaixo foi inventado ou presumido no sistema. Cada item fica vazio, desativado ou marcado como pendente até ser informado no painel.

## Decisões e autorizações

| # | Pendência | Onde |
|---|---|---|
| 1 | Autorizar a criação dos recursos Cloudflare (D1, R2, Worker) e a publicação | [GUIA-DEPLOY](GUIA-DEPLOY.md) |
| 2 | Tornar o repositório GitHub **privado** (hoje está público) | GitHub → Settings |
| 3 | Escolher e **registrar** o domínio (nenhum foi registrado) | ver "Domínios" abaixo |
| 4 | Autorizar (ou não) um teste real de baixo valor no Mercado Pago | [MERCADO-PAGO](MERCADO-PAGO.md) |

## Informações do negócio

| # | Pendência | Onde no painel |
|---|---|---|
| 5 | Razão social, CNPJ, Cadastur, endereço, telefone, WhatsApp, e-mail, horário de atendimento | Dados do site |
| 6 | Localização exata (coordenadas), orientações de chegada, estacionamento | Dados do site |
| 7 | Quantidade real de suítes, nomes, capacidades, camas, áreas | Suítes |
| 8 | Comodidades reais (todas começam desativadas) | Categorias e comodidades |
| 9 | Preços reais: base, dias da semana, temporadas, feriados, adicionais por pessoa e criança, taxas | Suítes, Tarifas, Configurações |
| 10 | Horários oficiais de entrada e saída | Configurações |
| 11 | Modelo de pagamento (integral, sinal, fixo, manual), parcelas e juros conforme a conta MP | Configurações |
| 12 | Políticas: cancelamento e reembolso, regras da casa, crianças, animais, pagamento, privacidade, termos | Políticas |
| 13 | Fotos e vídeos reais da propriedade e das suítes | Mídias |
| 14 | Texto "Sobre", história, proprietários (opcional) | Aparência |
| 15 | Depoimentos reais **com autorização** dos hóspedes | Conteúdo |
| 16 | Pontos da região conferidos (distâncias e tempos) | Conteúdo |
| 17 | Encarregado de dados (LGPD) | Dados do site |
| 18 | Logotipo definitivo (hoje: nome em texto e ícone simples) | Aparência / arquivos do projeto |

## Credenciais (somente nos segredos do Cloudflare)

| # | Pendência |
|---|---|
| 19 | Conta Mercado Pago da Suítes Recanto da Lagoa: Access Token, assinatura do webhook, ID da conta; chave Pix cadastrada |
| 20 | Conta Resend e domínio verificado para e-mail |
| 21 | Conta Cloudflare da Suítes Recanto da Lagoa e token para o deploy pelo GitHub (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) |

## Domínios

A consulta automática de disponibilidade **não pôde ser feita**: o ambiente de desenvolvimento não tem acesso aos serviços de consulta (RDAP do Registro.br e da Verisign). Nenhum domínio foi verificado nem registrado.

| Domínio | Situação | Como verificar |
|---|---|---|
| suitesrecantodalagoa.com.br | não verificado | registro.br |
| recantodalagoasuites.com.br | não verificado | registro.br |
| suitesrecantodalagoa.com | não verificado | qualquer registrador .com |

Recomendação: `suitesrecantodalagoa.com.br`, que coincide com o nome do projeto e do repositório, se estiver disponível. Registrar também uma variação próxima ajuda a proteger a marca. O registro de `.com.br` exige CPF ou CNPJ do titular, que deve ser o proprietário. Até lá, o site funciona no endereço gratuito `*.workers.dev` da Cloudflare. Depois do registro, configure o domínio no Cloudflare e defina `ENDERECO_SITE`.

## Instagram

O link do Instagram aponta para o endereço atual do perfil (`instagram.com/pepe_suitesrecantodalagoa`), porque o endereço real precisa ser mantido para funcionar. Se o perfil for renomeado sem "pepe", atualize o link em Dados do site. Não houve leitura automática do perfil (sem raspagem, conforme pedido). Para exibir publicações no site, envie as imagens em Mídias e cadastre os links em Aparência → Instagram.

## Melhorias sugeridas (não implementadas)

- Banner de consentimento de cookies (pré-requisito para Analytics e Pixel).
- Autenticação em dois fatores no painel.
- Envio de mensagens pelo WhatsApp Business API (hoje: links prontos).
- Emissão de nota fiscal (fora do escopo).
