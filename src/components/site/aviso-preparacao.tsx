"use client";

import { usePathname } from "next/navigation";

// Aviso de site em preparação. Na página inicial no modelo da marca ele dá lugar à faixa editável.
export function AvisoPreparacao({ ocultarNoInicio, cabecalhoMarca }: { ocultarNoInicio: boolean; cabecalhoMarca: boolean }) {
  const caminho = usePathname();
  if (ocultarNoInicio && caminho === "/") return null;
  return (
    <div className={`fixed inset-x-0 z-30 bg-black/75 px-4 py-1.5 text-center text-xs text-white print:hidden ${cabecalhoMarca ? "top-16 lg:top-[clamp(76px,5.65vw,100px)]" : "top-16 sm:top-20"}`}>
      Site em preparação: informações, fotos e condições ainda estão sendo confirmadas pelo estabelecimento.
    </div>
  );
}
