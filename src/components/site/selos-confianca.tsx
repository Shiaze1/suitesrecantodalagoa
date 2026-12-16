import type { ReactNode } from "react";
import { IconeChave, IconeConversa, IconeEscudo } from "../icones";

// Cartões de confiança abaixo da busca. Só afirmações verdadeiras do sistema; o WhatsApp só aparece se cadastrado.
export function SelosConfianca({ whatsapp, linkWhatsApp }: { whatsapp: string; linkWhatsApp: string | null }) {
  const selos: { icone: ReactNode; titulo: string; texto: string; href?: string }[] = [
    { icone: <IconeEscudo />, titulo: "Pagamento seguro", texto: "Processado pelo Mercado Pago; os dados do cartão não passam pelo nosso site" },
    { icone: <IconeChave />, titulo: "Reserva direta", texto: "Você reserva direto com a hospedagem, sem intermediários" },
    ...(linkWhatsApp ? [{ icone: <IconeConversa />, titulo: "Atendimento no WhatsApp", texto: whatsapp, href: linkWhatsApp }] : []),
  ];
  return (
    <ul className={`container-site mt-4 grid gap-3 ${selos.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`} aria-label="Por que reservar com a gente">
      {selos.map((s) => {
        const conteudo = (
          <>
            <span className="grid size-10 shrink-0 place-items-center rounded-xl ring-1" style={{ background: "color-mix(in oklab, var(--t-primaria) 10%, var(--t-superficie))", color: "var(--t-primaria)", borderColor: "var(--t-borda)" }}>{s.icone}</span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{s.titulo}</span>
              <span className="block truncate text-xs text-suave">{s.texto}</span>
            </span>
          </>
        );
        const classe = "flex items-center gap-3 rounded-2xl border p-3 backdrop-blur";
        const estilo = { borderColor: "var(--t-borda)", background: "color-mix(in oklab, var(--t-superficie) 72%, transparent)" };
        return (
          <li key={s.titulo}>
            {s.href ? <a href={s.href} target="_blank" rel="noopener noreferrer" className={`${classe} transition hover:brightness-105`} style={estilo}>{conteudo}</a> : <div className={classe} style={estilo}>{conteudo}</div>}
          </li>
        );
      })}
    </ul>
  );
}
