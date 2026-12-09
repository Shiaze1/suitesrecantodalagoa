import Link from "next/link";
import type { ReactNode } from "react";

export function Cabecalho({ titulo, descricao, children }: { titulo: string; descricao?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-sans text-2xl font-bold tracking-tight">{titulo}</h1>
        {descricao && <p className="mt-1 max-w-3xl text-sm text-suave">{descricao}</p>}
      </div>
      {children}
    </div>
  );
}

export function Bloco({ titulo, children, acoes, className = "" }: { titulo?: string; children: ReactNode; acoes?: ReactNode; className?: string }) {
  return (
    <section className={`cartao p-5 ${className}`}>
      {(titulo || acoes) && <div className="mb-4 flex flex-wrap items-center justify-between gap-2">{titulo && <h2 className="font-sans text-lg font-semibold">{titulo}</h2>}{acoes}</div>}
      {children}
    </section>
  );
}

export function Expansivel({ resumo, children, aberto }: { resumo: ReactNode; children: ReactNode; aberto?: boolean }) {
  return (
    <details open={aberto} className="group">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-semibold text-primaria-forte hover:bg-fundo2">{resumo}</summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}

export function Campo({ rotulo, children, dica, className = "" }: { rotulo: string; children: ReactNode; dica?: string; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="rotulo">{rotulo}</span>
      <span className="mt-1 block">{children}</span>
      {dica && <span className="dica">{dica}</span>}
    </label>
  );
}

export function Interruptor({ nome, rotulo, marcado, dica }: { nome: string; rotulo: string; marcado?: boolean; dica?: string }) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" name={nome} defaultChecked={marcado} className="mt-0.5 size-4" />
      <span>{rotulo}{dica && <span className="dica">{dica}</span>}</span>
    </label>
  );
}

const CORES = { cinza: "bg-gray-100 text-gray-800", verde: "bg-emerald-100 text-emerald-900", vermelho: "bg-red-100 text-red-800", ambar: "bg-amber-100 text-amber-900", azul: "bg-sky-100 text-sky-900", roxo: "bg-violet-100 text-violet-900" };
export type Cor = keyof typeof CORES;
export function Etiqueta({ cor = "cinza", children }: { cor?: Cor; children: ReactNode }) {
  return <span className={`selo ${CORES[cor]}`}>{children}</span>;
}

export function Indicador({ rotulo, valor, detalhe, href }: { rotulo: string; valor: ReactNode; detalhe?: ReactNode; href?: string }) {
  const corpo = (
    <>
      <p className="text-xs font-semibold uppercase tracking-wide text-suave">{rotulo}</p>
      <p className="mt-1 text-2xl font-bold">{valor}</p>
      {detalhe && <p className="mt-0.5 text-xs text-suave">{detalhe}</p>}
    </>
  );
  return href ? <Link href={href} className="cartao block p-4 hover:border-primaria">{corpo}</Link> : <div className="cartao p-4">{corpo}</div>;
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-borda p-6 text-center text-sm text-suave">{children}</p>;
}

export function Aviso({ tipo = "info", children }: { tipo?: "info" | "alerta" | "erro"; children: ReactNode }) {
  const c = { info: "border-sky-200 bg-sky-50 text-sky-900", alerta: "border-amber-300 bg-amber-50 text-amber-900", erro: "border-red-300 bg-red-50 text-red-900" }[tipo];
  return <div role={tipo === "erro" ? "alert" : "status"} className={`rounded-lg border p-3 text-sm ${c}`}>{children}</div>;
}
