import { receberAviso } from "@/lib/financeiro";

// Webhook do Mercado Pago (conta própria da Suítes Recanto da Lagoa — nunca a do Viagens Certas).
// A assinatura (x-signature) é validada; o estado é sempre consultado na API antes de aplicar.
export async function POST(req: Request) {
  return receberAviso(req);
}

export function GET() {
  return new Response("Método não permitido.", { status: 405 });
}
