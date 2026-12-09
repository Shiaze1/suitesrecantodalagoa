import { EventoMeta } from "@/components/site/meta-pixel";
import { idDoEvento } from "@/lib/meta";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { SemAcesso } from "@/components/site/sem-acesso";
import { TelaPagamento } from "@/components/site/tela-pagamento";
import { banco, obterConfigReservas } from "@/lib/db";
import { ambiente } from "@/lib/env";
import { formatarDataLonga } from "@/lib/hospedagem/datas";
import { pagamentosDaReserva } from "@/lib/motor/pagamentos";
import { opcoesParcelamento } from "@/lib/parcelamento";
import { pendenciasPagamento } from "@/lib/pagamento";
import { reservaComAcesso } from "@/lib/reserva-publica";

export const metadata: Metadata = { title: "Pagamento", robots: { index: false } };

export default async function Pagamento({ params, searchParams }: PageProps<"/reserva/[codigo]/pagamento">) {
  const [{ codigo }, sp] = await Promise.all([params, searchParams]);
  const a = await reservaComAcesso(codigo, sp.t);
  if (!a.acesso) return <SemAcesso />;
  const r = a.reserva;
  const q = a.token ? `?t=${a.token}` : "";
  if (r.statusReserva !== "pendente") redirect(`/reserva/${r.codigo}${q}`);
  const [cfg, amb, pend] = await Promise.all([obterConfigReservas(), ambiente(), pendenciasPagamento()]);
  const valor = Math.max(0, r.valorAntecipado - r.valorPago);
  const pendente = (await pagamentosDaReserva(await banco(), r.id)).filter((p) => p.status === "pendente" && p.provedor_id && (!p.expira_em || p.expira_em > new Date().toISOString())).at(-1);
  const qrSvg = pendente?.pix_copia_cola ? await QRCode.toString(pendente.pix_copia_cola, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) : null;
  const indisponivel = amb === "producao" && pend.length > 0;

  return (
    <div className="container-site max-w-3xl pt-28 pb-20 sm:pt-32">
      <EventoMeta nome="InitiateCheckout" eventId={idDoEvento("InitiateCheckout", r.codigo)} dados={{ content_ids: r.unidades.map((u) => String(u.suiteId)), contents: r.unidades.map((u) => ({ id: String(u.suiteId), quantity: 1 })), content_type: "product", num_items: r.unidades.length, value: r.total / 100, currency: "BRL", order_id: r.codigo }} />
      <p className="text-sm text-suave">Reserva <strong className="font-mono">{r.codigo}</strong></p>
      <h1 className="mt-1 text-3xl sm:text-4xl">Pagamento</h1>
      <p className="mt-2 text-suave">{r.unidades.map((u) => u.nome).join(", ")} · {formatarDataLonga(r.checkin)} → {formatarDataLonga(r.checkout)}</p>
      <div className="mt-8">
        {indisponivel ? (
          // Produção sem configuração válida: NÃO há modo simulado; a cobrança fica bloqueada.
          <div role="alert" className="cartao p-5">
            <p className="font-semibold">Pagamento online temporariamente indisponível.</p>
            <p className="mt-1 text-sm text-suave">Suas datas continuam reservadas até o fim do prazo. Fale conosco para concluir a reserva.</p>
          </div>
        ) : (
          <TelaPagamento
            codigo={r.codigo}
            token={a.token}
            expiraEm={r.expiraEm}
            valor={valor}
            metodos={{ pix: cfg.metodos.pix, cartao: cfg.metodos.cartao }}
            parcelas={opcoesParcelamento(valor, cfg).map((o) => ({ parcelas: o.parcelas, valorParcela: o.valorParcela, semJuros: o.semJuros }))}
            cobranca={pendente ? { metodo: pendente.metodo, valor: pendente.valor, parcelas: pendente.parcelas, pix: pendente.pix_copia_cola, qrSvg, url: pendente.url_pagamento } : null}
            teste={amb !== "producao"}
            conferirLogo={sp.retorno === "1"}
          />
        )}
      </div>
      <p className="mt-8 text-sm"><Link href={`/reserva/${r.codigo}${q}`} className="link">Ver detalhes da reserva</Link></p>
    </div>
  );
}
