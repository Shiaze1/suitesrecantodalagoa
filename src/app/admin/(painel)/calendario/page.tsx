import Link from "next/link";
import { Cabecalho, Etiqueta } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco, obterConfigReservas } from "@/lib/db";
import { DIAS_CURTOS, dataValida, diaDaSemana, hojeNoFuso, somarDias } from "@/lib/hospedagem/datas";
import { listarSuites } from "@/lib/motor/catalogo";
import { mapaCalendario, type CelulaCalendario } from "@/lib/painel";
import { STATUS_SUITE } from "@/lib/rotulos";

export const metadata = { title: "Calendário" };

function cor(c: CelulaCalendario) {
  if (c.tipo === "bloqueio") return c.bloqueio === "externo" ? "bg-externo" : c.bloqueio === "manutencao" || c.bloqueio === "interdicao" ? "bg-manutencao" : "bg-operacional";
  if (c.estadia === "hospedado") return "bg-hospedado";
  if (c.status === "pendente" || c.temporario) return "bg-aguardando";
  return "bg-ocupado";
}

export default async function Calendario({ searchParams }: PageProps<"/admin/calendario">) {
  const u = await exigirPermissao("reservas.ver");
  const sp = await searchParams;
  const cfg = await obterConfigReservas();
  const hoje = hojeNoFuso(cfg.fuso);
  const de = typeof sp.de === "string" && dataValida(sp.de) ? sp.de : somarDias(hoje, -1);
  const dias = sp.dias === "30" ? 30 : sp.dias === "60" ? 60 : 14;
  const datas = Array.from({ length: dias }, (_, i) => somarDias(de, i));
  const ate = somarDias(de, dias);
  const [suites, mapa] = await Promise.all([listarSuites(await banco()), mapaCalendario(de, ate)]);
  const podeLancar = u.permissoes.includes("reservas.lancar");
  const nav = (d: string, n = dias) => `/admin/calendario?de=${d}&dias=${n}`;

  return (
    <div>
      <Cabecalho titulo="Calendário de ocupação" descricao="Cada célula é uma noite. Clique numa noite livre para lançar uma reserva ou numa ocupada para abrir a reserva.">
        <div className="flex flex-wrap gap-2 text-sm">
          <Link className="botao-contorno !min-h-9" href={nav(somarDias(de, -dias))}>← Anterior</Link>
          <Link className="botao-contorno !min-h-9" href={nav(somarDias(hoje, -1))}>Hoje</Link>
          <Link className="botao-contorno !min-h-9" href={nav(somarDias(de, dias))}>Próximo →</Link>
          {[14, 30, 60].map((n) => <Link key={n} className={n === dias ? "botao !min-h-9" : "botao-contorno !min-h-9"} href={nav(de, n)}>{n} dias</Link>)}
        </div>
      </Cabecalho>
      <div className="mb-3 flex flex-wrap gap-3 text-xs">
        {[["bg-livre", "Livre"], ["bg-ocupado", "Confirmada"], ["bg-aguardando", "Aguardando pagamento"], ["bg-hospedado", "Hospedado"], ["bg-operacional", "Bloqueio"], ["bg-manutencao", "Manutenção/interdição"], ["bg-externo", "Canal externo (iCal)"]].map(([c, t]) => (
          <span key={t} className="flex items-center gap-1"><span className={`inline-block size-3 rounded ${c}`} />{t}</span>
        ))}
      </div>
      {!suites.length ? <p className="text-suave">Cadastre as suítes para ver o calendário. <Link className="link" href="/admin/suites">Cadastrar suítes</Link></p> : (
        <div className="cartao overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 min-w-40 bg-superficie p-2 text-left">Suíte</th>
                {datas.map((d) => {
                  const dw = diaDaSemana(d);
                  return <th key={d} className={`min-w-11 border-l border-borda p-1 text-center font-medium ${d === hoje ? "bg-amber-100" : dw === 0 || dw === 6 ? "bg-fundo2" : ""}`}><span className="block text-suave">{DIAS_CURTOS[dw]}</span>{d.slice(8)}/{d.slice(5, 7)}</th>;
                })}
              </tr>
            </thead>
            <tbody>
              {suites.map((s) => (
                <tr key={s.id} className="border-t border-borda">
                  <th className="sticky left-0 z-10 bg-superficie p-2 text-left font-normal">
                    <span className="block font-semibold">{s.numero} · {s.nome}</span>
                    <Etiqueta cor={STATUS_SUITE[s.statusOperacional]?.[1]}>{STATUS_SUITE[s.statusOperacional]?.[0]}</Etiqueta>
                  </th>
                  {datas.map((d) => {
                    const c = mapa.get(`${s.id}:${d}`);
                    if (!c) {
                      return (
                        <td key={d} className="border-l border-borda p-0">
                          {podeLancar && d >= hoje ? <Link href={`/admin/reservas/nova?suite=${s.id}&checkin=${d}&checkout=${somarDias(d, 1)}`} className="block h-12 bg-livre/15 hover:bg-livre/40" aria-label={`Lançar reserva ${s.nome} em ${d}`} /> : <span className="block h-12" />}
                        </td>
                      );
                    }
                    const titulo = c.tipo === "reserva" ? `${c.codigo} · ${c.nome}` : `Bloqueio: ${c.nome}`;
                    const href = c.tipo === "reserva" ? `/admin/reservas/${c.codigo}` : "/admin/bloqueios";
                    return (
                      <td key={d} className="border-l border-white/40 p-0">
                        <Link href={href} title={titulo} className={`block h-12 overflow-hidden px-1 py-1 text-[10px] leading-tight text-white ${cor(c)}`}>
                          {c.inicio && <span className="block truncate font-semibold">{c.tipo === "reserva" ? c.nome?.split(" ")[0] : c.nome}</span>}
                          {c.inicio && c.tipo === "reserva" && <span className="block truncate opacity-90">{c.canal !== "site" ? c.canal : ""}</span>}
                        </Link>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
