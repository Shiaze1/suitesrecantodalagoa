// Modelos de mensagens (e-mail) editáveis no painel. Apenas variáveis da lista abaixo são aceitas;
// todo valor é escapado (sem HTML do usuário), o que protege contra injeção de conteúdo.

export const VARIAVEIS = {
  nome: "Primeiro nome do hóspede",
  nome_completo: "Nome completo do hóspede",
  codigo: "Código da reserva",
  suite: "Nome(s) da(s) suíte(s)",
  checkin: "Data de entrada",
  checkout: "Data de saída",
  hora_checkin: "Horário de entrada",
  hora_checkout: "Horário de saída",
  noites: "Quantidade de noites",
  total: "Valor total",
  pago: "Valor pago",
  saldo: "Saldo restante",
  link: "Link seguro da reserva",
  endereco: "Endereço da hospedagem",
  contato: "Telefone/WhatsApp de contato",
  estabelecimento: "Nome do estabelecimento",
} as const;

export type Variavel = keyof typeof VARIAVEIS;

export const TIPOS_MODELO = {
  reserva_criada: "Reserva criada (aguardando pagamento)",
  pagamento_pendente: "Lembrete de pagamento pendente",
  pagamento_aprovado: "Pagamento aprovado",
  confirmacao: "Confirmação de hospedagem / voucher",
  lembrete_checkin: "Lembrete de entrada + instruções de chegada",
  lembrete_checkout: "Lembrete de saída",
  alteracao: "Alteração de reserva",
  cancelamento: "Cancelamento",
  estorno: "Estorno",
  sem_disponibilidade: "Pagamento recebido sem disponibilidade",
  avaliacao: "Solicitação de avaliação",
} as const;

export type TipoModelo = keyof typeof TIPOS_MODELO;
export type Modelo = { assunto: string; corpo: string };

export const MODELOS_PADRAO: Record<TipoModelo, Modelo> = {
  reserva_criada: { assunto: "Reserva {{codigo}} aguardando pagamento", corpo: "Olá, {{nome}}!\n\nRecebemos sua reserva {{codigo}} para {{suite}}, de {{checkin}} a {{checkout}} ({{noites}} noite(s)).\nPara garanti-la, conclua o pagamento pelo link abaixo dentro do prazo indicado na página.\n\n{{link}}\n\n{{estabelecimento}}" },
  pagamento_pendente: { assunto: "Falta pouco: conclua o pagamento da reserva {{codigo}}", corpo: "Olá, {{nome}}!\n\nSua reserva {{codigo}} ainda aguarda pagamento. Após o prazo, as datas são liberadas.\n\n{{link}}" },
  pagamento_aprovado: { assunto: "Pagamento recebido — reserva {{codigo}}", corpo: "Olá, {{nome}}!\n\nRecebemos seu pagamento. Valor pago até agora: {{pago}}. Saldo restante: {{saldo}}.\n\n{{link}}" },
  confirmacao: { assunto: "Hospedagem confirmada — {{codigo}}", corpo: "Olá, {{nome}}!\n\nSua hospedagem está confirmada.\nSuíte: {{suite}}\nEntrada: {{checkin}} a partir das {{hora_checkin}}\nSaída: {{checkout}} até as {{hora_checkout}}\nTotal: {{total}} · Pago: {{pago}} · Saldo: {{saldo}}\n\nVoucher e detalhes: {{link}}\n\nEndereço: {{endereco}}\nContato: {{contato}}\n\n{{estabelecimento}}" },
  lembrete_checkin: { assunto: "Sua estadia começa em breve — {{codigo}}", corpo: "Olá, {{nome}}!\n\nEsperamos você em {{checkin}}, a partir das {{hora_checkin}}.\nEndereço: {{endereco}}\nSaldo a pagar: {{saldo}}\n\nInstruções de chegada e voucher: {{link}}" },
  lembrete_checkout: { assunto: "Check-out amanhã — {{codigo}}", corpo: "Olá, {{nome}}! Lembramos que a saída é em {{checkout}} até as {{hora_checkout}}. Obrigado pela estadia!" },
  alteracao: { assunto: "Reserva {{codigo}} alterada", corpo: "Olá, {{nome}}! Sua reserva foi alterada: {{suite}}, de {{checkin}} a {{checkout}}. Total: {{total}}.\n\n{{link}}" },
  cancelamento: { assunto: "Reserva {{codigo}} cancelada", corpo: "Olá, {{nome}}. Sua reserva {{codigo}} foi cancelada. Se houver valores a devolver, você receberá um aviso de estorno.\n\n{{link}}" },
  estorno: { assunto: "Estorno da reserva {{codigo}}", corpo: "Olá, {{nome}}. Solicitamos o estorno referente à reserva {{codigo}}. O prazo de crédito depende do meio de pagamento.\n\n{{link}}" },
  sem_disponibilidade: { assunto: "Sobre o pagamento da reserva {{codigo}}", corpo: "Olá, {{nome}}. Seu pagamento foi recebido após o prazo e as datas já não estavam disponíveis. Iniciamos a devolução integral do valor. Entre em contato para buscarmos outra data: {{contato}}." },
  avaliacao: { assunto: "Como foi sua estadia?", corpo: "Olá, {{nome}}! Obrigado por se hospedar conosco. Se puder, responda este e-mail contando como foi sua experiência." },
};

export const escaparHtml = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function variaveisInvalidas(texto: string) {
  return [...texto.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)].map((m) => m[1]).filter((v) => !(v in VARIAVEIS));
}

export function aplicarModelo(texto: string, valores: Partial<Record<Variavel, string>>) {
  return texto.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_, v: string) => (v in VARIAVEIS ? (valores[v as Variavel] ?? "") : ""));
}

// Corpo em texto → HTML seguro (escapa tudo; links e quebras de linha são formatados depois do escape).
export function corpoParaHtml(texto: string, cor = "#234B43", titulo = "Suítes Recanto da Lagoa") {
  const seguro = escaparHtml(texto)
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:' + cor + '">$1</a>')
    .replace(/\n/g, "<br>");
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#F5F0E6;font-family:Arial,Helvetica,sans-serif;color:#1f2a27">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:${cor};color:#F5F0E6;padding:20px 24px;font-family:Georgia,serif;font-size:20px">${escaparHtml(titulo)}</td></tr>
<tr><td style="padding:24px;font-size:15px;line-height:1.6">${seguro}</td></tr>
</table></td></tr></table></body></html>`;
}
