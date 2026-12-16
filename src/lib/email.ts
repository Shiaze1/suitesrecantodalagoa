import "server-only";
import { lerEnv } from "./env";

export type Mensagem = { para: string; assunto: string; html: string; texto: string; responderPara?: string; chave?: string };
export type Remetente = { nome: string; configurado: boolean; de?: string; enviar(m: Mensagem): Promise<void> };

// Resend (reaproveitado do projeto base). Sem RESEND_API_KEY/EMAIL_REMETENTE próprios, nada é enviado.
export async function remetente(): Promise<Remetente> {
  const e = await lerEnv();
  const url = e.RESEND_API_URL || "https://api.resend.com/emails";
  if (!e.RESEND_API_KEY || !e.EMAIL_REMETENTE) {
    return { nome: "Não configurado", configurado: false, async enviar() { throw new Error("Envio de e-mail não configurado (RESEND_API_KEY / EMAIL_REMETENTE)."); } };
  }
  return {
    nome: "Resend",
    configurado: true,
    de: e.EMAIL_REMETENTE,
    async enviar(m) {
      const resp = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${e.RESEND_API_KEY}`, "Content-Type": "application/json", ...(m.chave ? { "Idempotency-Key": m.chave } : {}) },
        body: JSON.stringify({ from: e.EMAIL_REMETENTE, to: [m.para], subject: m.assunto, html: m.html, text: m.texto, ...(m.responderPara ? { reply_to: m.responderPara } : {}) }),
      });
      if (!resp.ok) throw new Error(`Resend respondeu ${resp.status}: ${(await resp.text()).slice(0, 300)}`);
    },
  };
}
