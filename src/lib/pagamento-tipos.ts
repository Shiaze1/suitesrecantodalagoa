// Tipos compartilhados do provedor de pagamento (módulo puro, usado pelo motor e pelos testes).
export type DetalheCobranca = {
  id: string;
  status: string;
  referencia: string | null;
  pago: boolean;
  valor: number;
  moeda: string;
  contaId: string | null;
  devolvidaTotal: boolean;
  contestacao: boolean;
  estornos: { valor: number; concluido: boolean }[];
  taxa: number | null;
  parcelas: number;
  recusado: boolean;
};
