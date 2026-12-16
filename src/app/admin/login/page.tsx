import type { Metadata } from "next";
import { FormLogin } from "@/components/admin/form-login";
import { CSS_PAINEL } from "@/lib/tema-painel";

export const metadata: Metadata = { title: "Entrar no painel", robots: { index: false, follow: false } };

export default function Login() {
  return (
    <main className="grid flex-1 place-items-center px-4 py-16">
      <style dangerouslySetInnerHTML={{ __html: CSS_PAINEL }} />
      <div className="cartao w-full max-w-sm p-7">
        <p className="text-xs font-semibold uppercase tracking-widest text-suave">Suítes Recanto da Lagoa</p>
        <h1 className="mt-2 font-sans text-xl font-bold">Painel administrativo</h1>
        <p className="mt-1 text-sm text-suave">Entre com seu usuário e senha.</p>
        <FormLogin />
      </div>
    </main>
  );
}
