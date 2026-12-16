"use client";

export function BotaoImprimir({ texto = "Imprimir ou salvar em PDF" }: { texto?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="botao-contorno print:hidden">
      {texto}
    </button>
  );
}
