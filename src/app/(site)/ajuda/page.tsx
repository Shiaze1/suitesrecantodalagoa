import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina } from "@/components/site/secao";
import { obterConfigReservas } from "@/lib/db";
import { lerConfigBruta } from "@/lib/motor/bd";
import { banco } from "@/lib/db";

export const metadata: Metadata = { title: "Perguntas frequentes" };

// Perguntas gerais sobre o funcionamento do site. Respostas comerciais (horários, crianças, animais,
// cancelamento) vêm do painel; sem cadastro, a resposta remete às políticas e ao atendimento.
export default async function Ajuda() {
  const [cfg, extras] = await Promise.all([obterConfigReservas(), lerConfigBruta<{ pergunta: string; resposta: string }[]>(await banco(), "faq")]);
  const base = [
    { pergunta: "Como faço uma reserva?", resposta: "Escolha as datas e o número de hóspedes, selecione a acomodação, preencha os dados do responsável e conclua o pagamento. As datas ficam bloqueadas para você durante o prazo do pagamento." },
    { pergunta: "Quando minha reserva é confirmada?", resposta: "Assim que o pagamento é aprovado pelo Mercado Pago. Você recebe o voucher por e-mail e pode consultá-lo em “Minhas reservas”." },
    { pergunta: "Quais formas de pagamento são aceitas?", resposta: [cfg.metodos.pix && "Pix", cfg.metodos.cartao && "cartão de crédito"].filter(Boolean).join(" e ") + ", processados com segurança pelo Mercado Pago." },
    { pergunta: "Como consulto minha reserva?", resposta: "Em “Minhas reservas”, com o código da reserva e o e-mail informado. O link também está no e-mail de confirmação." },
    { pergunta: "Como funciona a cobrança de crianças?", resposta: `Informe a idade de cada criança na busca: o valor é calculado conforme a política de crianças do estabelecimento${cfg.politicaCriancas.idadeGratuita ? ` (crianças até ${cfg.politicaCriancas.idadeGratuita - 1} anos podem ser isentas, conforme as condições exibidas no resumo)` : ""}.` },
    { pergunta: "Posso cancelar?", resposta: "Reservas ainda não pagas podem ser desistidas na própria página de pagamento. Para reservas pagas, valem as regras da política de cancelamento aceita no momento da reserva; fale com a equipe." },
  ];
  const lista = [...base, ...(Array.isArray(extras) ? extras : [])];
  return (
    <>
      <CabecalhoPagina titulo="Perguntas frequentes" />
      <div className="container-site max-w-3xl space-y-3 py-12">
        {lista.map((p) => (
          <details key={p.pergunta} className="cartao p-5">
            <summary className="cursor-pointer font-semibold">{p.pergunta}</summary>
            <p className="mt-3 whitespace-pre-line text-suave">{p.resposta}</p>
          </details>
        ))}
        <p className="pt-4 text-sm">Veja também: <Link href="/politicas/cancelamento" className="link">cancelamento</Link> · <Link href="/politicas/regras" className="link">regras da hospedagem</Link> · <Link href="/contato" className="link">contato</Link></p>
      </div>
    </>
  );
}
