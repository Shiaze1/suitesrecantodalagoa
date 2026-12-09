"use client";

import { useActionState } from "react";
import { entrar, type Estado } from "@/app/admin/actions";

export function FormLogin() {
  const [estado, acao, enviando] = useActionState<Estado, FormData>(entrar, {});
  return (
    <form action={acao} className="mt-6 space-y-4">
      <label className="block">
        <span className="rotulo">Usuário</span>
        <input name="usuario" required autoFocus autoComplete="username" className="campo" placeholder="admin" />
      </label>
      <label className="block">
        <span className="rotulo">Senha</span>
        <input name="senha" type="password" required autoComplete="current-password" className="campo" />
      </label>
      {estado.erro && <p role="alert" className="text-sm font-medium text-red-700">{estado.erro}</p>}
      <button disabled={enviando} className="botao w-full">{enviando ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}
