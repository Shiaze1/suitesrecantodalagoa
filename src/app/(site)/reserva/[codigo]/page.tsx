import { EventoMeta } from "@/components/site/meta-pixel";
import { idDoEvento } from "@/lib/meta";
import type { Metadata } from "next";
import Link from "next/link";
import { SemAcesso } from "@/components/site/sem-acesso";
import { linkWhatsApp } from "@/lib/contato";
import { obterConfigSite } from "@/lib/db";
import { formatarDataLonga } from "@/lib/hospedagem/datas";
import { formatarPreco, plural } from "@/lib/format";
import { reservaComAcesso, ROTULO_ESTADIA, ROTULO_PAGAMENTO, ROTULO_RESERVA } from "@/lib/reserva-publica";

export const metadata: Metadata = { title: "Minha reserva", robots: { index: false } };

export default async function MinhaReserva({ params, searchParams }: PageProps<"/reserva/[codigo]">) {
  const [{ codigo }, sp] = await Promise.all([params, searchParams]);
  const a = await reservaComAcesso(codigo, sp.t);
  if (!a.acesso) return <SemAcesso />;
  const r = a.reserva;
  const site = await obterConfigSite();
  const q = a.token ? `?t=${a.token}` : "";
  const c = r.condicoes as { horaCheckin?: string; horaCheckout?: string; politicas?: { slug: string; versao: number; titulo: string }[] };
  const wa = linkWhatsApp(site, `Olá! Tenho uma dúvida sobre a reserva ${r.codigo}.`);
  const saldo = Math.max(0, r.total - r.valorPago);
  const cor = r.statusReserva === "confirmada" ? "bg-green-100 text-green-900" : r.statusReserva === "pendente" ? "bg-amber-100 text-amber-900" : "bg-red-100 text-red-900";

  return (
    <div className="container-site max-w-3xl pt-28 pb-20 sm:pt-32">
      {r.statusReserva === "confirmada" && r.canalId === "site" && r.valorPago > 0 && (
        <EventoMeta nome="Purchase" eventId={idDoEvento("Purchase", r.codigo)} dados={{ content_ids: r.unidades.map((u) => String(u.suiteId)), contents: r.unidades.map((u) => ({ id: String(u.suiteId), quantity: 1 })), content_type: "product", num_items: r.unidades.length, value: r.total / 100, currency: "BRL", order_id: r.codigo }} />
      )}
      <p className="text-sm text-suave">Reserva</p>
      <h1 className="font-mono text-3xl tracking-wider sm:text-4xl">{r.codigo}</h1>
      <p className="mt-3 flex flex-wrap gap-2">
        <span className={`selo ${cor}`}>{ROTULO_RESERVA[r.statusReserva]}</span>
        <span className="selo" style={{ background: "var(--t-fundo2)" }}>{ROTULO_PAGAMENTO[r.statusPagamento] ?? r.statusPagamento}</span>
        {r.statusReserva === "confirmada" && <span className="selo" style={{ background: "var(--t-fundo2)" }}>{ROTULO_ESTADIA[r.statusEstadia]}</span>}
      </p>
      {r.divergencia && <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Identificamos uma pendência nesta reserva e nossa equipe entrará em contato. Se preferir, fale conosco.</p>}
      {r.statusReserva === "pendente" && (
        <div className="cartao mt-6 flex flex-wrap items-center justify-between gap-3 p-5">
          <p>Conclua o pagamento para garantir a reserva.</p>
          <Link href={`/reserva/${r.codigo}/pagamento${q}`} className="botao-destaque">Ir para o pagamento</Link>
        </div>
      )}
      <section className="cartao mt-6 p-5 sm:p-6">
        <h2 className="text-xl">Hospedagem</h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          <div><dt className="text-suave">Entrada</dt><dd className="font-semibold">{formatarDataLonga(r.checkin)}{c.horaCheckin ? `, a partir das ${c.horaCheckin}` : ""}</dd></div>
          <div><dt className="text-suave">Saída</dt><dd className="font-semibold">{formatarDataLonga(r.checkout)}{c.horaCheckout ? `, até ${c.horaCheckout}` : ""}</dd></div>
          <div><dt className="text-suave">Acomodação</dt><dd className="font-semibold">{r.unidades.map((u) => u.nome).join(", ")}</dd></div>
          <div><dt className="text-suave">Hóspedes</dt><dd className="font-semibold">{plural(r.adultos, "adulto", "adultos")}{r.criancas ? `, ${plural(r.criancas, "criança", "crianças")}` : ""} · {plural(r.noites, "noite", "noites")}</dd></div>
          <div><dt className="text-suave">Responsável</dt><dd className="font-semibold">{r.hospede.nome}</dd></div>
        </dl>
      </section>
      <section className="cartao mt-6 p-5 sm:p-6">
        <h2 className="text-xl">Valores</h2>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between"><dt>Diárias</dt><dd>{formatarPreco(r.subtotal)}</dd></div>
          {r.descontos > 0 && <div className="flex justify-between text-green-800"><dt>Descontos</dt><dd>− {formatarPreco(r.descontos)}</dd></div>}
          {r.taxas > 0 && <div className="flex justify-between"><dt>Taxas</dt><dd>{formatarPreco(r.taxas)}</dd></div>}
          {r.servicos > 0 && <div className="flex justify-between"><dt>Serviços</dt><dd>{formatarPreco(r.servicos)}</dd></div>}
          <div className="flex justify-between border-t border-borda pt-2 font-semibold"><dt>Total</dt><dd>{formatarPreco(r.total)}</dd></div>
          <div className="flex justify-between"><dt>Pago</dt><dd>{formatarPreco(r.valorPago)}</dd></div>
          {saldo > 0 && r.statusReserva === "confirmada" && <div className="flex justify-between font-semibold"><dt>Saldo a pagar</dt><dd>{formatarPreco(saldo)}</dd></div>}
        </dl>
      </section>
      <div className="mt-6 flex flex-wrap gap-3">
        {r.statusReserva === "confirmada" && <Link href={`/reserva/${r.codigo}/voucher${q}`} className="botao">Ver voucher</Link>}
        {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="botao-contorno">Falar sobre esta reserva</a>}
      </div>
      {c.politicas && c.politicas.length > 0 && (
        <p className="mt-8 text-xs text-suave">Condições aceitas na reserva: {c.politicas.map((p) => `${p.titulo} (versão ${p.versao})`).join(", ")}. Para alterações ou cancelamento de reservas pagas, fale com a equipe; as regras aplicáveis são as aceitas no momento da reserva.</p>
      )}
    </div>
  );
}
