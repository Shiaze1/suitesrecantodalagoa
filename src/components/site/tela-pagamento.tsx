"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { desistirReserva, iniciarPagamento, simularPagamentoSite, situacaoReserva } from "@/app/(site)/actions";
import { formatarPreco } from "@/lib/format";
import { IconeCartao, IconePix } from "../icones";

type Cobranca = { metodo: string; valor: number; parcelas: number; pix: string | null; qrSvg: string | null; url: string | null };
type Props = {
  codigo: string;
  token: string | null;
  expiraEm: string | null;
  valor: number;
  metodos: { pix: boolean; cartao: boolean };
  parcelas: { parcelas: number; valorParcela: number; semJuros: boolean }[];
  cobranca: Cobranca | null;
  teste: boolean;
  conferirLogo: boolean;
};

const segundosAte = (iso: string | null) => (iso ? Math.max(0, Math.floor((new Date(iso).getTime() - Date.now()) / 1000)) : null);

export function TelaPagamento({ codigo, token, expiraEm, valor, metodos, parcelas, cobranca, teste, conferirLogo }: Props) {
  const router = useRouter();
  const [restante, setRestante] = useState(() => segundosAte(expiraEm));
  const [erro, setErro] = useState("");
  const [n, setN] = useState(1);
  const [ocupado, iniciar] = useTransition();
  const [copiado, setCopiado] = useState(false);
  const voltas = useRef(0);

  useEffect(() => {
    if (!expiraEm) return;
    const t = setInterval(() => {
      const r = segundosAte(expiraEm);
      setRestante(r);
      if (r === 0) { clearInterval(t); router.refresh(); }
    }, 1000);
    return () => clearInterval(t);
  }, [expiraEm, router]);

  // Verifica a situação a cada 5 s; a cada 3ª verificação (ou logo no retorno do checkout) consulta o provedor.
  useEffect(() => {
    if (!cobranca) return;
    const verificar = async () => {
      voltas.current += 1;
      const s = await situacaoReserva(codigo, conferirLogo && voltas.current === 1 ? true : voltas.current % 3 === 0, token).catch(() => null);
      if (s && s.reserva !== "pendente") router.refresh();
    };
    if (conferirLogo) verificar();
    const t = setInterval(verificar, 5000);
    return () => clearInterval(t);
  }, [codigo, token, cobranca, conferirLogo, router]);

  const gerar = (metodo: "pix" | "cartao") =>
    iniciar(async () => {
      setErro("");
      const r = await iniciarPagamento(codigo, metodo, metodo === "cartao" ? n : 1, token).catch(() => ({ ok: false as const, erro: "Falha de conexão. Tente novamente." }));
      if (!r.ok) setErro(r.erro);
      else router.refresh();
    });

  const mm = restante == null ? "" : `${String(Math.floor(restante / 60)).padStart(2, "0")}:${String(restante % 60).padStart(2, "0")}`;
  return (
    <div className="space-y-5">
      {teste && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Ambiente de teste/homologação</p>
          <p>Nenhum valor real é cobrado. Use “Simular pagamento aprovado” para testar o fluxo.</p>
        </div>
      )}
      <div className="cartao flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-sm text-suave">Valor a pagar agora</p>
          <p className="text-3xl font-semibold">{formatarPreco(cobranca?.valor ?? valor)}</p>
          {cobranca && cobranca.parcelas > 1 && <p className="text-sm text-suave">em até {cobranca.parcelas}x no cartão</p>}
        </div>
        {restante != null && (
          <div role="timer" className={`rounded-xl px-4 py-2 text-center ${restante < 180 ? "bg-red-50 text-red-800" : ""}`} style={restante >= 180 ? { background: "var(--t-fundo2)" } : undefined}>
            <p className="text-xs">Datas reservadas para você por</p>
            <p className="text-2xl font-semibold tabular-nums">{mm}</p>
          </div>
        )}
      </div>

      {!cobranca ? (
        <div className="cartao p-5">
          <h2 className="text-xl">Escolha a forma de pagamento</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {metodos.pix && (
              <button type="button" disabled={ocupado} onClick={() => gerar("pix")} className="cartao flex items-center gap-3 p-4 text-left hover:border-primaria">
                <IconePix width={28} height={28} /><span><span className="block font-semibold">Pix</span><span className="text-sm text-suave">Aprovação em instantes</span></span>
              </button>
            )}
            {metodos.cartao && (
              <div className="cartao p-4">
                <p className="flex items-center gap-3 font-semibold"><IconeCartao width={28} height={28} /> Cartão de crédito</p>
                {parcelas.length > 1 && (
                  <label className="mt-3 block text-sm"><span className="rotulo">Parcelas</span>
                    <select className="campo mt-1" value={n} onChange={(e) => setN(Number(e.target.value))}>
                      {parcelas.map((p) => <option key={p.parcelas} value={p.parcelas}>{p.parcelas}x de {formatarPreco(p.valorParcela)}{p.parcelas > 1 && p.semJuros ? " sem juros" : ""}</option>)}
                    </select>
                  </label>
                )}
                <button type="button" disabled={ocupado} onClick={() => gerar("cartao")} className="botao mt-3 w-full">Pagar com cartão</button>
                <p className="mt-2 text-xs text-suave">Ambiente seguro do Mercado Pago. Os dados do cartão não passam pelo nosso site.</p>
              </div>
            )}
          </div>
          {ocupado && <p className="mt-4 text-sm text-suave" aria-live="polite">Gerando a cobrança…</p>}
        </div>
      ) : cobranca.metodo === "pix" ? (
        <div className="cartao p-5">
          <h2 className="text-xl">Pague com Pix</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-suave">
            <li>Abra o app do seu banco e escolha Pix.</li><li>Leia o QR Code ou use o “copia e cola”.</li><li>Confirme. Esta página atualiza sozinha.</li>
          </ol>
          <div className="mt-5 grid gap-5 sm:grid-cols-[210px_1fr] sm:items-center">
            {cobranca.qrSvg && <div role="img" aria-label="QR Code do Pix" className="mx-auto size-[210px] rounded-xl bg-white p-2 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: cobranca.qrSvg }} />}
            {cobranca.pix && (
              <div className="min-w-0">
                <p className="rotulo">Pix copia e cola</p>
                <p className="mt-1 break-all rounded-lg p-3 font-mono text-xs" style={{ background: "var(--t-fundo2)" }}>{cobranca.pix}</p>
                <button type="button" className="botao mt-3" onClick={async () => { await navigator.clipboard.writeText(cobranca.pix!); setCopiado(true); setTimeout(() => setCopiado(false), 2500); }}>{copiado ? "Copiado!" : "Copiar código"}</button>
              </div>
            )}
          </div>
          <p className="mt-5 text-sm text-suave" aria-live="polite">Aguardando a confirmação do pagamento…</p>
        </div>
      ) : (
        <div className="cartao p-5">
          <h2 className="text-xl">Pague com cartão</h2>
          {cobranca.url ? (
            <>
              <p className="mt-1 text-sm text-suave">A página segura do Mercado Pago abre em seguida. Ao concluir, volte para cá: confirmamos o pagamento diretamente com o Mercado Pago.</p>
              <a href={cobranca.url} className="botao-destaque mt-4">Ir para o pagamento seguro</a>
            </>
          ) : (
            <p className="mt-1 text-sm text-suave">{teste ? "No ambiente de teste não há página de cartão; use a simulação abaixo." : "Pagamento com cartão indisponível agora. Tente Pix."}</p>
          )}
        </div>
      )}

      {erro && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{erro}</p>}
      {teste && cobranca && (
        <button type="button" disabled={ocupado} className="botao w-full !bg-amber-600" onClick={() => iniciar(async () => { await simularPagamentoSite(codigo, token); router.refresh(); })}>
          Simular pagamento aprovado (teste)
        </button>
      )}
      <button type="button" disabled={ocupado} className="text-sm text-suave underline" onClick={() => { if (confirm("Desistir desta reserva e liberar as datas?")) iniciar(async () => { const r = await desistirReserva(codigo, token); if (!r.ok) setErro(r.erro ?? ""); router.refresh(); }); }}>
        Desistir da reserva
      </button>
    </div>
  );
}
