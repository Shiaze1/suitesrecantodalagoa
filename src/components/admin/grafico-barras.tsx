import { formatarPreco } from "@/lib/format";

type Barra = { chave: string; rotulo: string; detalhe: string; valor: number };

// Gráfico de barras de uma série (receita por dia ou por mês). A dica aparece
// ao passar o mouse ou focar a coluna inteira, que é a área de toque.
export function GraficoBarras({ barras, titulo }: { barras: Barra[]; titulo: string }) {
  const max = Math.max(...barras.map((b) => b.valor), 1);
  // Rótulos do eixo só em algumas colunas, para não encavalar.
  const passo = Math.ceil(barras.length / 8);
  return (
    <figure>
      <div className="relative pt-5">
        {/* Linha do maior valor, com o rótulo acima dela para não cobrir as barras. */}
        <div className="pointer-events-none absolute inset-x-0 top-5 border-t border-dashed border-slate-200" aria-hidden />
        <span className="pointer-events-none absolute top-0 right-0 text-[11px] text-slate-600 tabular-nums" aria-hidden>
          {formatarPreco(max)}
        </span>
        <ol className="flex h-48 items-end gap-0.5 border-b border-slate-300" aria-label={titulo}>
          {barras.map((b, i) => (
            <li
              key={b.chave}
              tabIndex={0}
              aria-label={`${b.rotulo}: ${formatarPreco(b.valor)}, ${b.detalhe}`}
              className="group relative flex h-full min-w-0 flex-1 items-end rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-600"
            >
              <span
                className="block w-full rounded-t bg-marca-500 transition-colors group-hover:bg-marca-600 group-focus-visible:bg-marca-600"
                style={{ height: b.valor ? `max(${(b.valor / max) * 100}%, 3px)` : 0 }}
              />
              <span
                role="tooltip"
                // Escondida com display:none (não alarga a página); abre para dentro do gráfico.
                className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-lg bg-profundo px-2.5 py-1.5 text-xs text-white shadow-lg group-hover:block group-focus:block ${
                  i < barras.length / 2 ? "left-0" : "right-0"
                }`}
              >
                <span className="block font-semibold">{b.rotulo}</span>
                <span className="block tabular-nums">{formatarPreco(b.valor)} · {b.detalhe}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-1 flex gap-0.5 text-[11px] text-slate-600" aria-hidden>
        {barras.map((b, i) => (
          <span key={b.chave} className="min-w-0 flex-1 overflow-visible whitespace-nowrap">
            {i % passo === 0 ? b.rotulo.split(" ")[0] : ""}
          </span>
        ))}
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-marca-700">Ver valores em tabela</summary>
        <table className="mt-2 w-full max-w-md text-sm">
          <tbody className="divide-y divide-slate-100">
            {barras.map((b) => (
              <tr key={b.chave}>
                <td className="py-1 pr-3">{b.rotulo}</td>
                <td className="py-1 pr-3 text-right tabular-nums">{formatarPreco(b.valor)}</td>
                <td className="py-1 text-right text-slate-600">{b.detalhe}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
