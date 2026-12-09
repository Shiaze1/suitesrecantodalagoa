import { EventoMeta } from "@/components/site/meta-pixel";
import type { Metadata } from "next";
import Link from "next/link";
import { FormReserva } from "@/components/site/form-reserva";
import { ResumoOrcamento } from "@/components/site/resumo-orcamento";
import { politicasPublicadas } from "@/lib/dados-site";
import { banco, todas } from "@/lib/db";
import { formatarDataLonga } from "@/lib/hospedagem/datas";
import { formatarPreco, plural } from "@/lib/format";
import { cotar } from "@/lib/motor/cotacao";
import { escreverUnidade, lerUnidades } from "@/lib/pedido";

export const metadata: Metadata = { title: "Finalizar reserva", robots: { index: false } };

const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const lista = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);

export default async function NovaReserva({ searchParams }: PageProps<"/reserva/nova">) {
  const sp = await searchParams;
  const checkin = um(sp.checkin);
  const checkout = um(sp.checkout);
  const unidades = lerUnidades(sp.u);
  const cupom = um(sp.cupom).slice(0, 30);
  const servicosIds = lista(sp.servico).map(Number).filter(Number.isInteger);
  const db = await banco();
  const res = await cotar(db, { checkin, checkout, unidades, cupom: cupom || null, servicos: servicosIds.map((id) => ({ id, quantidade: Number(um(sp[`qtd_${id}`])) || 1 })), contexto: "site" });
  if (!res.ok) {
    return (
      <div className="container-site max-w-2xl pt-32 pb-20">
        <h1 className="text-3xl">Não foi possível continuar</h1>
        <p className="mt-3">{res.erro.mensagem}</p>
        <Link href={`/disponibilidade?checkin=${checkin}&checkout=${checkout}`} className="botao mt-6">Voltar à busca</Link>
      </div>
    );
  }
  const c = res.cotacao;
  const [servicos, politicas] = await Promise.all([
    todas<{ id: number; nome: string; descricao: string; preco: number; cobranca: string; max_quantidade: number }>(db, "SELECT id, nome, descricao, preco, cobranca, max_quantidade FROM servicos_adicionais WHERE ativo = 1 AND publico = 1 ORDER BY ordem, nome"),
    politicasPublicadas(),
  ]);
  const base: [string, string][] = [["checkin", checkin], ["checkout", checkout], ...unidades.map((u): [string, string] => ["u", escreverUnidade(u)])];
  const ocultos: [string, string][] = [...base, ["cupom", c.cupom ? cupom : ""], ...c.orcamento.servicos.flatMap((s): [string, string][] => [["servico", String(s.id)], [`qtd_${s.id}`, String(s.quantidade)]])];
  const cobranca: Record<string, string> = { reserva: "por reserva", pessoa: "por pessoa", diaria: "por noite", quantidade: "por unidade" };
  const pessoas = c.unidades.reduce((t, u) => t + u.adultos + u.idadesCriancas.length, 0);

  return (
    <div className="container-site pt-28 pb-20 sm:pt-32">
      <EventoMeta nome="AddToCart" dados={{ content_ids: c.unidades.map((u) => String(u.suite.id)), contents: c.unidades.map((u) => ({ id: String(u.suite.id), quantity: 1 })), content_name: c.unidades.map((u) => u.suite.nome).join(", "), content_type: "product", num_items: c.unidades.length, value: c.orcamento.total / 100, currency: "BRL", checkin_date: checkin, checkout_date: checkout }} />
      <h1 className="text-3xl sm:text-4xl">Finalizar reserva</h1>
      <p className="mt-2 text-suave">{formatarDataLonga(checkin)} → {formatarDataLonga(checkout)} · {plural(c.noites, "noite", "noites")} · {plural(pessoas, "hóspede", "hóspedes")}</p>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="cartao order-2 p-5 sm:p-7 lg:order-1">
          <FormReserva ocultos={ocultos} totalVisto={c.orcamento.total} politicas={politicas.filter((p) => p.slug !== "privacidade").map((p) => ({ slug: p.slug, titulo: p.titulo }))} exigeDocumento={false} antecipado={c.orcamento.antecipado} />
        </div>
        <aside className="order-1 space-y-5 lg:order-2 lg:sticky lg:top-28 lg:self-start">
          <div className="cartao p-5">
            <h2 className="mb-4 text-xl">Resumo</h2>
            <ResumoOrcamento o={c.orcamento} unidades={c.unidades.map((u) => ({ nome: u.suite.nome, subtotal: u.subtotal, noites: u.diarias }))} />
          </div>
          <form method="get" className="cartao space-y-4 p-5">
            {base.map(([k, v], i) => <input key={`${k}${i}`} type="hidden" name={k} value={v} />)}
            {servicos.length > 0 && (
              <fieldset>
                <legend className="rotulo mb-2">Serviços adicionais (opcionais)</legend>
                <ul className="space-y-2 text-sm">
                  {servicos.map((s) => (
                    <li key={s.id}>
                      <label className="flex items-start gap-2">
                        <input type="checkbox" name="servico" value={s.id} defaultChecked={servicosIds.includes(s.id)} className="mt-1" />
                        <span>{s.nome} — {formatarPreco(s.preco)} {cobranca[s.cobranca]}{s.descricao && <span className="block text-xs text-suave">{s.descricao}</span>}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            )}
            <label className="block"><span className="rotulo">Cupom de desconto</span><input name="cupom" defaultValue={cupom} className="campo mt-1 uppercase" maxLength={30} /></label>
            {c.erroCupom && <p role="alert" className="text-sm text-red-700">{c.erroCupom}</p>}
            {c.cupom && <p className="text-sm text-green-800">Cupom {c.cupom.codigo} aplicado.</p>}
            <button type="submit" className="botao-contorno w-full">Atualizar resumo</button>
          </form>
        </aside>
      </div>
    </div>
  );
}
