import { gerarLinkIcal, revogarLinkIcal, salvarCanal, sincronizarCanal } from "@/app/admin/acoes-catalogo";
import { FormAdmin } from "@/components/admin/form-admin";
import { Aviso, Bloco, Cabecalho, Campo, Etiqueta, Interruptor, Vazio } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco, todas } from "@/lib/db";
import { formatarDataHora } from "@/lib/format";
import { formatarDataCurta } from "@/lib/hospedagem/datas";
import { listarSuites } from "@/lib/motor/catalogo";

export const metadata = { title: "Canais e iCal" };

type Canal = { id: string; nome: string; externo: number; comissao_bps: number; ativo: number; ical_url: string | null; ical_suite_id: number | null; ical_ultima_sync: string | null; ical_erro: string | null };
type Link = { token_hash: string; suite_id: number; descricao: string; criado_em: string; revogado_em: string | null };
type Conflito = { canal_id: string; uid: string; suite_id: number; inicio: string; fim: string; conflito: string };

export default async function Canais() {
  await exigirPermissao("comercial");
  const db = await banco();
  const [canais, suites, links, conflitos] = await Promise.all([
    todas<Canal>(db, "SELECT * FROM canais_reserva ORDER BY externo, nome"),
    listarSuites(db),
    todas<Link>(db, "SELECT * FROM links_ical ORDER BY revogado_em IS NOT NULL, criado_em DESC"),
    todas<Conflito>(db, "SELECT canal_id, uid, suite_id, inicio, fim, conflito FROM ical_eventos WHERE conflito IS NOT NULL ORDER BY inicio"),
  ]);
  const nomeSuite = new Map(suites.map((s) => [s.id, `${s.numero} ${s.nome}`]));
  return (
    <div className="space-y-5">
      <Cabecalho titulo="Canais de venda e calendários iCal" descricao="Sincronização por iCal (padrão aberto). Não há integração oficial com Booking, Airbnb ou outras plataformas: o iCal pode atrasar, por isso conflitos são exibidos aqui e nunca sobrescrevem reservas." />
      {conflitos.length > 0 && (
        <Aviso tipo="erro">
          <b>{conflitos.length} conflito(s) de calendário externo</b>
          <ul className="mt-1 list-disc pl-5">{conflitos.map((c) => <li key={`${c.canal_id}:${c.uid}`}>{c.canal_id}: {nomeSuite.get(c.suite_id)} {formatarDataCurta(c.inicio)}–{formatarDataCurta(c.fim)} — {c.conflito}</li>)}</ul>
          <p className="mt-1">Resolva manualmente (contate o canal ou realoque a reserva) e sincronize de novo.</p>
        </Aviso>
      )}
      <Bloco titulo="Canais">
        <ul className="divide-y divide-borda">{canais.map((c) => (
          <li key={c.id} className="py-3">
            <div className="mb-2 flex flex-wrap items-center gap-2"><b>{c.nome}</b>{!!c.externo && <Etiqueta cor="roxo">externo</Etiqueta>}{c.ical_ultima_sync && <span className="text-xs text-suave">última sincronização {formatarDataHora(c.ical_ultima_sync)}</span>}{c.ical_erro && <Etiqueta cor="vermelho">{c.ical_erro}</Etiqueta>}</div>
            <FormAdmin acao={salvarCanal} botao="Salvar" className="grid gap-3 sm:grid-cols-5 sm:items-end">
              <input type="hidden" name="id" value={c.id} />
              <Campo rotulo="Comissão (%)"><input name="comissao" defaultValue={String(c.comissao_bps / 100)} className="campo" /></Campo>
              {c.externo ? <>
                <Campo rotulo="URL iCal para importar" className="sm:col-span-2"><input name="ical_url" type="url" defaultValue={c.ical_url ?? ""} placeholder="https://…" className="campo" /></Campo>
                <Campo rotulo="Suíte correspondente"><select name="ical_suite_id" defaultValue={c.ical_suite_id ?? ""} className="campo"><option value="">—</option>{suites.map((s) => <option key={s.id} value={s.id}>{s.numero} {s.nome}</option>)}</select></Campo>
              </> : <div className="sm:col-span-3" />}
              <Interruptor nome="ativo" rotulo="Ativo" marcado={!!c.ativo} />
            </FormAdmin>
            {c.ical_url && <FormAdmin acao={sincronizarCanal} botao="Sincronizar agora" className="mt-2"><input type="hidden" name="id" value={c.id} /></FormAdmin>}
          </li>
        ))}</ul>
      </Bloco>
      <Bloco titulo="Exportar calendário (links iCal)">
        <p className="mb-3 text-sm text-suave">Cada link exporta apenas as noites ocupadas de uma suíte, sem nome ou dados de hóspedes. O link completo é exibido uma única vez; se vazar, revogue e gere outro.</p>
        <FormAdmin acao={gerarLinkIcal} botao="Gerar link" className="grid gap-3 sm:grid-cols-3 sm:items-end">
          <Campo rotulo="Suíte"><select name="suite_id" className="campo">{suites.map((s) => <option key={s.id} value={s.id}>{s.numero} {s.nome}</option>)}</select></Campo>
          <Campo rotulo="Para onde (descrição)"><input name="descricao" placeholder="ex.: Booking — suíte 1" className="campo" /></Campo>
        </FormAdmin>
        {links.length ? <table className="mt-4 w-full text-sm"><thead><tr className="text-left text-suave"><th>Suíte</th><th>Descrição</th><th>Criado</th><th /></tr></thead>
          <tbody>{links.map((l) => (
            <tr key={l.token_hash} className={`border-t border-borda ${l.revogado_em ? "opacity-50" : ""}`}>
              <td className="py-1">{nomeSuite.get(l.suite_id) ?? l.suite_id}</td><td>{l.descricao}</td><td>{formatarDataHora(l.criado_em)}</td>
              <td>{l.revogado_em ? "revogado" : <FormAdmin acao={revogarLinkIcal} botao="Revogar" perigo><input type="hidden" name="token_hash" value={l.token_hash} /></FormAdmin>}</td>
            </tr>
          ))}</tbody></table> : <Vazio>Nenhum link gerado.</Vazio>}
      </Bloco>
    </div>
  );
}
