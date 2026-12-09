// Papéis e permissões granulares do painel. Verificadas SEMPRE no servidor (exigirPermissao);
// o menu só esconde o que o usuário não pode usar.

export type Papel = "proprietario" | "administrador" | "financeiro" | "recepcao" | "atendimento" | "limpeza" | "manutencao";

export const PERMISSOES = {
  painel: "Ver o painel e a própria conta",
  "reservas.ver": "Ver reservas, calendário e hóspedes",
  "reservas.lancar": "Lançar e alterar reservas e bloqueios",
  "reservas.cancelar": "Cancelar reservas",
  "reservas.preco": "Negociar preço de reservas",
  recepcao: "Check-in, check-out e no-show",
  limpeza: "Atualizar tarefas de limpeza",
  manutencao: "Registrar e atualizar manutenções",
  "hospedes.dados": "Ver documentos e dados pessoais completos",
  "financeiro.ver": "Ver recebimentos, saldos e relatórios",
  "financeiro.registrar": "Registrar pagamentos manuais e despesas",
  "financeiro.estornar": "Estornar pagamentos e conciliar",
  acomodacoes: "Cadastrar suítes, categorias e comodidades",
  tarifas: "Configurar tarifas, temporadas, restrições e pacotes",
  comercial: "Cupons, promoções, serviços e canais",
  site: "Editar aparência, conteúdo e mídias do site",
  configuracao: "Configurações, integrações e automações",
  usuarios: "Gerenciar usuários e permissões",
  auditoria: "Consultar auditoria e diagnósticos",
} as const;

export type Permissao = keyof typeof PERMISSOES;
const todas = Object.keys(PERMISSOES) as Permissao[];

export const papeis: Record<Papel, { nome: string; descricao: string; permissoes: Permissao[] }> = {
  proprietario: { nome: "Proprietário", descricao: "Acesso total, inclusive usuários.", permissoes: todas },
  administrador: { nome: "Administrador", descricao: "Opera e configura tudo, exceto gerenciar usuários.", permissoes: todas.filter((p) => p !== "usuarios") },
  financeiro: { nome: "Financeiro", descricao: "Recebimentos, conciliação, estornos, despesas e relatórios.", permissoes: ["painel", "reservas.ver", "financeiro.ver", "financeiro.registrar", "financeiro.estornar", "hospedes.dados"] },
  recepcao: { nome: "Recepção", descricao: "Check-in/out, reservas, pagamentos presenciais e hóspedes.", permissoes: ["painel", "reservas.ver", "reservas.lancar", "recepcao", "hospedes.dados", "financeiro.registrar", "limpeza"] },
  atendimento: { nome: "Atendimento", descricao: "Consulta e lança reservas e bloqueios.", permissoes: ["painel", "reservas.ver", "reservas.lancar"] },
  limpeza: { nome: "Limpeza", descricao: "Tarefas de limpeza e estado das suítes.", permissoes: ["painel", "limpeza"] },
  manutencao: { nome: "Manutenção", descricao: "Manutenções e bloqueios técnicos.", permissoes: ["painel", "manutencao"] },
};

export function permissoesDe(papel: Papel, extras: string[] = []): Permissao[] {
  const base = papeis[papel]?.permissoes ?? [];
  return [...new Set([...base, ...extras.filter((x): x is Permissao => x in PERMISSOES)])];
}

export const pode = (perms: readonly Permissao[], p: Permissao) => perms.includes(p);
