"use client";

import { useActionState } from "react";
import { consultarReserva, type EstadoForm } from "@/app/(site)/actions";

export function FormConsulta() {
  const [estado, enviar, enviando] = useActionState<EstadoForm, FormData>(consultarReserva, {});
  return (
    <form action={enviar} className="cartao space-y-4 p-6">
      <label className="block"><span className="rotulo">Código da reserva</span><input name="codigo" className="campo mt-1 font-mono uppercase" autoComplete="off" required defaultValue={estado.campos?.codigo} /></label>
      <label className="block"><span className="rotulo">E-mail usado na reserva</span><input name="email" type="email" className="campo mt-1" autoComplete="email" required defaultValue={estado.campos?.email} /></label>
      {estado.erro && <p role="alert" className="text-sm text-red-700">{estado.erro}</p>}
      <button type="submit" className="botao w-full" disabled={enviando}>{enviando ? "Consultando…" : "Consultar"}</button>
    </form>
  );
}
