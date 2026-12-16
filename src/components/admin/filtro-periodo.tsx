export function FiltroPeriodo({ inicio, fim, extra }: { inicio: string; fim: string; extra?: React.ReactNode }) {
  return (
    <form className="mb-5 flex flex-wrap items-end gap-3" method="get">
      <label className="text-sm"><span className="rotulo block">De</span><input type="date" name="inicio" defaultValue={inicio} className="campo" /></label>
      <label className="text-sm"><span className="rotulo block">Até (exclusivo)</span><input type="date" name="fim" defaultValue={fim} className="campo" /></label>
      <button className="botao-sec">Aplicar</button>
      {extra}
    </form>
  );
}
