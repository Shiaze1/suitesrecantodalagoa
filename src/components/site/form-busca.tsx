"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  hoje: string;
  inicial?: { checkin?: string; checkout?: string; adultos?: number; idades?: number[] };
  compacto?: boolean;
  destino?: string;
};

const somar = (d: string, n: number) => {
  const x = new Date(d + "T12:00:00Z");
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};

// Motor de busca: datas (entrada/saída), adultos e crianças com idade (a idade define a cobrança).
export function FormBusca({ hoje, inicial, compacto, destino = "/disponibilidade" }: Props) {
  const router = useRouter();
  const [checkin, setCheckin] = useState(inicial?.checkin ?? "");
  const [checkout, setCheckout] = useState(inicial?.checkout ?? "");
  const [adultos, setAdultos] = useState(inicial?.adultos ?? 2);
  const [idades, setIdades] = useState<(number | "")[]>(inicial?.idades ?? []);
  const [erro, setErro] = useState("");

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!checkin || !checkout) return setErro("Escolha as datas de entrada e saída.");
    if (checkout <= checkin) return setErro("A saída deve ser depois da entrada.");
    if (idades.some((i) => i === "")) return setErro("Informe a idade de cada criança.");
    setErro("");
    const q = new URLSearchParams({ checkin, checkout, adultos: String(adultos) });
    if (idades.length) q.set("criancas", idades.join(","));
    router.push(`${destino}?${q}`);
  }

  return (
    <form onSubmit={enviar} className={`cartao grid gap-3 p-4 text-left sm:p-5 ${compacto ? "grid-cols-2 [&>button]:col-span-2 [&>button]:lg:w-full" : "md:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto_auto]"} items-end`} aria-label="Consultar disponibilidade">
      <label className="block">
        <span className="rotulo">Entrada</span>
        <input type="date" className="campo mt-1" min={hoje} value={checkin} required
          onChange={(e) => { setCheckin(e.target.value); if (e.target.value && (!checkout || checkout <= e.target.value)) setCheckout(somar(e.target.value, 1)); }} />
      </label>
      <label className="block">
        <span className="rotulo">Saída</span>
        <input type="date" className="campo mt-1" min={checkin ? somar(checkin, 1) : somar(hoje, 1)} value={checkout} required onChange={(e) => setCheckout(e.target.value)} />
      </label>
      <label className="block">
        <span className="rotulo">Adultos</span>
        <select className="campo mt-1" value={adultos} onChange={(e) => setAdultos(Number(e.target.value))}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="rotulo">Crianças</span>
        <select className="campo mt-1" value={idades.length} onChange={(e) => { const n = Number(e.target.value); setIdades((v) => Array.from({ length: n }, (_, i) => v[i] ?? "")); }}>
          {Array.from({ length: 7 }, (_, i) => i).map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <button type="submit" className="botao-destaque h-11 w-full lg:w-auto">Consultar</button>
      {idades.length > 0 && (
        <fieldset className="col-span-full flex flex-wrap gap-3">
          <legend className="rotulo mb-1">Idade das crianças (na data da viagem)</legend>
          {idades.map((v, i) => (
            <label key={i} className="block">
              <span className="sr-only">Idade da criança {i + 1}</span>
              <select className="campo w-28" value={v} onChange={(e) => setIdades((l) => l.map((x, j) => (j === i ? (e.target.value === "" ? "" : Number(e.target.value)) : x)))}>
                <option value="">Criança {i + 1}</option>
                {Array.from({ length: 18 }, (_, a) => a).map((a) => <option key={a} value={a}>{a === 0 ? "Menos de 1 ano" : `${a} ano${a > 1 ? "s" : ""}`}</option>)}
              </select>
            </label>
          ))}
        </fieldset>
      )}
      {erro && <p role="alert" className="col-span-full text-sm font-medium text-red-700">{erro}</p>}
    </form>
  );
}
