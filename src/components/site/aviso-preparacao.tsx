"use client";

import { usePathname } from "next/navigation";

// Aviso de site em preparação (não aparece na página inicial, que segue o modelo aprovado).
export function AvisoPreparacao() {
  if (usePathname() === "/") return null;
  return (
    <div className="fixed inset-x-0 top-16 z-30 bg-black/75 px-4 py-1.5 text-center text-xs text-white sm:top-20 print:hidden">
      Site em preparação: informações, fotos e condições ainda estão sendo confirmadas pelo estabelecimento.
    </div>
  );
}
