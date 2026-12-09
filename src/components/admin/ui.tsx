import type { ReactNode } from "react";

export function Cabecalho({ titulo, descricao, children }: { titulo: string; descricao?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{titulo}</h1>
        {descricao && <p className="mt-1 max-w-2xl text-sm text-slate-600">{descricao}</p>}
      </div>
      {children}
    </div>
  );
}

export function Carregando() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-64 animate-pulse rounded-lg bg-slate-200" />
      <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />
    </div>
  );
}

// Bloco expansível usado para "Adicionar" e "Editar" sem precisar de estado no cliente.
export function Expansivel({ resumo, children, aberto }: { resumo: ReactNode; children: ReactNode; aberto?: boolean }) {
  return (
    <details open={aberto} className="group">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-marca-700 hover:bg-marca-50">
        {resumo}
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}

export function Campo({ rotulo, children, dica, className = "" }: { rotulo: string; children: ReactNode; dica?: string; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="rotulo">{rotulo}</span>
      {children}
      {dica && <span className="mt-1 block text-xs text-slate-600">{dica}</span>}
    </label>
  );
}

export function Interruptor({ nome, rotulo, marcado }: { nome: string; rotulo: string; marcado?: boolean }) {
  return (
    <label className="inline-flex items-center gap-2 text-sm text-slate-700">
      <input type="checkbox" name={nome} defaultChecked={marcado} className="size-4 accent-marca-600" />
      {rotulo}
    </label>
  );
}

export function Etiqueta({ cor = "slate", children }: { cor?: "slate" | "verde" | "vermelho" | "ambar"; children: ReactNode }) {
  const cores = {
    slate: "bg-slate-100 text-slate-700",
    verde: "bg-emerald-100 text-emerald-800",
    vermelho: "bg-red-100 text-red-700",
    ambar: "bg-amber-100 text-amber-800",
  };
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cores[cor]}`}>{children}</span>;
}
