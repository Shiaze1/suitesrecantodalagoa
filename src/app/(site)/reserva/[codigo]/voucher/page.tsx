import type { Metadata } from "next";
import QRCode from "qrcode";
import { BotaoImprimir } from "@/components/botao-imprimir";
import { SemAcesso } from "@/components/site/sem-acesso";
import { enderecoCompleto } from "@/lib/contato";
import { obterConfigSite } from "@/lib/db";
import { enderecoSite } from "@/lib/env";
import { formatarDataLonga } from "@/lib/hospedagem/datas";
import { formatarPreco, formatarTelefone, plural } from "@/lib/format";
import { reservaComAcesso } from "@/lib/reserva-publica";

export const metadata: Metadata = { title: "Voucher", robots: { index: false } };

// Voucher imprimível. O QR Code abre a reserva no painel (exige login da equipe) para agilizar o check-in.
export default async function Voucher({ params, searchParams }: PageProps<"/reserva/[codigo]/voucher">) {
  const [{ codigo }, sp] = await Promise.all([params, searchParams]);
  const a = await reservaComAcesso(codigo, sp.t);
  if (!a.acesso) return <SemAcesso />;
  const r = a.reserva;
  if (r.statusReserva !== "confirmada") return <div className="container-site pt-32 pb-20"><h1 className="text-3xl">Voucher disponível após a confirmação da reserva.</h1></div>;
  const [site, base] = await Promise.all([obterConfigSite(), enderecoSite()]);
  const qr = await QRCode.toString(`${base}/admin/reservas/${r.codigo}`, { type: "svg", margin: 1 });
  const c = r.condicoes as { horaCheckin?: string; horaCheckout?: string };
  const saldo = Math.max(0, r.total - r.valorPago);
  return (
    <div className="container-site max-w-3xl pt-28 pb-20 sm:pt-32 print:pt-0">
      <div className="mb-4 flex justify-end"><BotaoImprimir /></div>
      <article className="cartao overflow-hidden print:shadow-none">
        <header className="flex items-center justify-between gap-4 p-6" style={{ background: "var(--t-primaria-forte)", color: "var(--t-primaria-contraste)" }}>
          <div><p className="font-titulo text-2xl">{site.nome}</p><p className="text-sm opacity-85">Voucher de hospedagem</p></div>
          <p className="font-mono text-xl tracking-wider">{r.codigo}</p>
        </header>
        <div className="grid gap-6 p-6 sm:grid-cols-[1fr_160px]">
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="text-suave">Hóspede responsável</dt><dd className="font-semibold">{r.hospede.nome}</dd></div>
            <div><dt className="text-suave">Acomodação</dt><dd className="font-semibold">{r.unidades.map((u) => u.nome).join(", ")}</dd></div>
            <div><dt className="text-suave">Entrada</dt><dd className="font-semibold">{formatarDataLonga(r.checkin)}{c.horaCheckin ? ` · a partir das ${c.horaCheckin}` : ""}</dd></div>
            <div><dt className="text-suave">Saída</dt><dd className="font-semibold">{formatarDataLonga(r.checkout)}{c.horaCheckout ? ` · até ${c.horaCheckout}` : ""}</dd></div>
            <div><dt className="text-suave">Hóspedes</dt><dd className="font-semibold">{plural(r.adultos, "adulto", "adultos")}{r.criancas ? `, ${plural(r.criancas, "criança", "crianças")}` : ""}</dd></div>
            <div><dt className="text-suave">Pagamento</dt><dd className="font-semibold">{saldo > 0 ? `Pago ${formatarPreco(r.valorPago)} · saldo ${formatarPreco(saldo)}` : `Pago ${formatarPreco(r.valorPago)}`}</dd></div>
          </dl>
          <div role="img" aria-label="QR Code da reserva" className="mx-auto size-40 rounded-lg bg-white p-2 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: qr }} />
        </div>
        <footer className="border-t border-borda p-6 text-sm">
          {enderecoCompleto(site) && <p><strong>Endereço:</strong> {enderecoCompleto(site)}</p>}
          {site.orientacoesChegada && <p className="mt-2 whitespace-pre-line"><strong>Como chegar:</strong> {site.orientacoesChegada}</p>}
          {site.estacionamento && <p className="mt-2"><strong>Estacionamento:</strong> {site.estacionamento}</p>}
          {(site.whatsapp || site.telefone) && <p className="mt-2"><strong>Contato:</strong> {formatarTelefone(site.whatsapp || site.telefone)}</p>}
          <p className="mt-3 text-xs text-suave">Apresente este voucher (impresso ou no celular) e um documento com foto na chegada.</p>
        </footer>
      </article>
    </div>
  );
}
