import type { Cor } from "@/components/admin/ui";

export const STATUS_RESERVA: Record<string, [string, Cor]> = {
  provisoria: ["Pré-reserva", "roxo"], pendente: ["Aguardando pagamento", "ambar"], confirmada: ["Confirmada", "verde"], cancelada: ["Cancelada", "vermelho"], expirada: ["Expirada", "cinza"],
};
export const STATUS_PAGAMENTO: Record<string, [string, Cor]> = {
  nao_pago: ["Não pago", "cinza"], parcial: ["Parcial", "ambar"], pago: ["Pago", "verde"], estornado_parcial: ["Estorno parcial", "roxo"], estornado: ["Estornado", "roxo"], divergente: ["Divergente", "vermelho"], nao_aplicavel: ["N/A", "cinza"],
};
export const STATUS_ESTADIA: Record<string, [string, Cor]> = {
  aguardando: ["Aguardando", "cinza"], hospedado: ["Hospedado", "azul"], finalizada: ["Finalizada", "verde"], nao_compareceu: ["No-show", "vermelho"],
};
export const STATUS_SUITE: Record<string, [string, Cor]> = {
  limpa: ["Limpa", "verde"], pronta: ["Pronta", "verde"], aguardando_limpeza: ["Aguardando limpeza", "ambar"], em_limpeza: ["Em limpeza", "azul"], inspecao: ["Inspeção", "roxo"], manutencao: ["Manutenção", "vermelho"], interditada: ["Interditada", "vermelho"],
};
export const STATUS_PAG_ITEM: Record<string, [string, Cor]> = {
  pendente: ["Pendente", "ambar"], aprovado: ["Aprovado", "verde"], recusado: ["Recusado", "vermelho"], cancelado: ["Cancelado", "cinza"], expirado: ["Expirado", "cinza"], estornado: ["Estornado", "roxo"], estornado_parcial: ["Estorno parcial", "roxo"], contestado: ["Contestado", "vermelho"], falhou: ["Falhou", "vermelho"],
};
export const METODO: Record<string, string> = { pix: "Pix", cartao: "Cartão", boleto: "Boleto", dinheiro: "Dinheiro", pix_direto: "Pix direto", maquininha: "Maquininha", transferencia: "Transferência", outro: "Outro" };
