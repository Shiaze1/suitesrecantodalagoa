"use client";

import { startTransition, useActionState, useRef, useState, type ReactNode } from "react";

export type Estado = { ok?: string; erro?: string; confirmar?: string };
type Props = { acao: (anterior: Estado, dados: FormData) => Promise<Estado>; children?: ReactNode; botao?: string; className?: string; perigo?: boolean; confirmarTexto?: string };

// Formulário do painel: envia sem limpar os campos, mostra o resultado e trata pedidos de confirmação.
export function FormAdmin({ acao, children, botao = "Salvar", className = "", perigo, confirmarTexto }: Props) {
  const [estado, executar, enviando] = useActionState(acao, {});
  const ultimo = useRef<FormData | null>(null);
  const [dispensado, setDispensado] = useState<Estado | null>(null);
  const pede = estado.confirmar && dispensado !== estado;
  function enviar(d: FormData) {
    if (confirmarTexto && !confirm(confirmarTexto)) return;
    ultimo.current = d;
    startTransition(() => executar(d));
  }
  return (
    <form noValidate className={className} onSubmit={(e) => { e.preventDefault(); enviar(new FormData(e.currentTarget)); }}>
      {children}
      {pede && (
        <div role="alertdialog" className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p>{estado.confirmar}</p>
          <div className="mt-3 flex gap-2">
            <button type="button" className="botao !bg-amber-600" disabled={enviando} onClick={() => { const d = ultimo.current; if (d) { d.set("confirmado", "1"); startTransition(() => executar(d)); } }}>Confirmar mesmo assim</button>
            <button type="button" className="botao-contorno" onClick={() => setDispensado(estado)}>Cancelar</button>
          </div>
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={enviando} className={perigo ? "botao-perigo" : "botao"}>{enviando ? "Salvando…" : botao}</button>
        <p aria-live="polite" className="text-sm">
          {estado.erro && <span className="font-medium text-red-700">{estado.erro}</span>}
          {estado.ok && !estado.erro && <span className="font-medium text-green-800">{estado.ok}</span>}
        </p>
      </div>
    </form>
  );
}
