import "server-only";
import { temAcesso } from "./acesso-reserva";
import { banco } from "./db";
import { buscarReserva } from "./motor/reservas";

// Carrega a reserva para páginas públicas, exigindo link assinado (?t=) ou cookie de acesso.
export async function reservaComAcesso(codigoBruto: string, token?: string | string[]) {
  const codigo = codigoBruto.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
  const t = Array.isArray(token) ? token[0] : token;
  if (!codigo || !(await temAcesso(codigo, t))) return { acesso: false as const, codigo };
  const r = await buscarReserva(await banco(), { codigo });
  if (!r) return { acesso: false as const, codigo };
  return { acesso: true as const, codigo, reserva: r, token: t ?? null };
}

export const ROTULO_RESERVA: Record<string, string> = {
  provisoria: "Pré-reserva", pendente: "Aguardando pagamento", confirmada: "Confirmada", cancelada: "Cancelada", expirada: "Expirada (prazo de pagamento encerrado)",
};
export const ROTULO_PAGAMENTO: Record<string, string> = {
  nao_pago: "Não pago", parcial: "Parcialmente pago", pago: "Pago", estornado_parcial: "Estorno parcial", estornado: "Estornado", divergente: "Em análise", nao_aplicavel: "Não se aplica",
};
export const ROTULO_ESTADIA: Record<string, string> = { aguardando: "Aguardando chegada", hospedado: "Hospedado", finalizada: "Estadia concluída", nao_compareceu: "Não compareceu" };
