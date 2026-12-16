import { executarAutomacoes } from "@/lib/automacoes";

// Chamado apenas pelo agendamento (worker.ts) com token efêmero; qualquer outra origem recebe 403.
export async function POST(req: Request) {
  const esperado = (globalThis as { __tokenAutomacoes?: string }).__tokenAutomacoes;
  if (!esperado || req.headers.get("x-token-automacoes") !== esperado) return new Response("Proibido.", { status: 403 });
  return Response.json(await executarAutomacoes());
}
