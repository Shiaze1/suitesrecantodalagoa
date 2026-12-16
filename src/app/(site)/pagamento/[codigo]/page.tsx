import { redirect } from "next/navigation";

// Retorno do Checkout Pro do Mercado Pago. O status da URL é ignorado: a página de pagamento
// consulta o provedor no servidor antes de considerar qualquer aprovação.
export default async function RetornoPagamento({ params }: PageProps<"/pagamento/[codigo]">) {
  const { codigo } = await params;
  redirect(`/reserva/${encodeURIComponent(codigo.toUpperCase().replace(/[^A-Z0-9]/g, ""))}/pagamento?retorno=1`);
}
