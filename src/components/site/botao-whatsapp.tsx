"use client";

import { usePathname } from "next/navigation";
import { IconeWhatsapp } from "../icones";

// Botão flutuante; escondido no checkout e no pagamento (barra de ação ocupa o rodapé no celular).
export function BotaoWhatsApp({ link }: { link: string }) {
  const caminho = usePathname();
  if (/^\/(reserva\/nova|reserva\/[^/]+\/pagamento)/.test(caminho)) return null;
  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar com a Suítes Recanto da Lagoa no WhatsApp"
      className="group fixed right-4 bottom-4 z-30 flex items-center gap-2 rounded-full bg-[#1f7a4d] p-3.5 text-white shadow-lg shadow-black/20 transition hover:-translate-y-0.5 hover:bg-[#17633e] print:hidden sm:right-6 sm:bottom-6"
    >
      <IconeWhatsapp width={26} height={26} strokeWidth={2} />
      <span className="hidden pr-1 text-sm font-semibold sm:group-hover:inline">WhatsApp</span>
    </a>
  );
}
