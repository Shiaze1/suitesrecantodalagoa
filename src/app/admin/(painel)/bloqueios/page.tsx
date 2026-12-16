import { excluirBloqueio, novoBloqueio } from "@/app/admin/acoes-reservas";
import { FormAdmin } from "@/components/admin/form-admin";
import { Bloco, Cabecalho, Campo, Etiqueta, Vazio } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco, obterConfigReservas } from "@/lib/db";
import { formatarDataCurta, hojeNoFuso, somarDias } from "@/lib/hospedagem/datas";
import { listarBloqueios } from "@/lib/motor/bloqueios";
import { listarSuites } from "@/lib/motor/catalogo";

export const metadata = { title: "Bloqueios" };
const TIPOS = { manual: "Bloqueio manual", manutencao: "Manutenção", interdicao: "Interdição", uso_proprio: "Uso próprio", externo: "Canal externo (iCal)" } as const;

export default async function Bloqueios() {
  await exigirPermissao("reservas.lancar");
  const db = await banco();
  const hoje = hojeNoFuso((await obterConfigReservas()).fuso);
  const [suites, lista] = await Promise.all([listarSuites(db), listarBloqueios(db, { de: somarDias(hoje, -7) })]);
  return (
    <div className="space-y-5">
      <Cabecalho titulo="Bloqueios de datas" descricao="Fecha noites para venda (manutenção, uso próprio, eventos). Não é possível bloquear noites que já têm reserva: os conflitos são listados." />
      <Bloco titulo="Novo bloqueio">
        <FormAdmin acao={novoBloqueio} botao="Bloquear" className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-4">
            <Campo rotulo="De (primeira noite)"><input type="date" name="inicio" className="campo" /></Campo>
            <Campo rotulo="Até (exclusivo)"><input type="date" name="fim" className="campo" /></Campo>
            <Campo rotulo="Tipo"><select name="tipo" className="campo">{Object.entries(TIPOS).filter(([k]) => k !== "externo").map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Campo>
            <Campo rotulo="Motivo"><input name="motivo" className="campo" /></Campo>
          </div>
          <fieldset><legend className="rotulo mb-1">Suítes</legend><div className="grid gap-1 sm:grid-cols-3">{suites.map((s) => <label key={s.id} className="flex gap-2 text-sm"><input type="checkbox" name="suite" value={s.id} /> {s.numero} · {s.nome}</label>)}</div></fieldset>
        </FormAdmin>
      </Bloco>
      <Bloco titulo="Bloqueios ativos e recentes">
        {lista.length ? (
          <ul className="divide-y divide-borda text-sm">
            {lista.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><strong>{b.suiteNumero} · {b.suiteNome}</strong> · {formatarDataCurta(b.inicio)} → {formatarDataCurta(b.fim)} <Etiqueta cor={b.tipo === "externo" ? "roxo" : "ambar"}>{TIPOS[b.tipo]}</Etiqueta> <span className="text-suave">{b.motivo}</span></span>
                <FormAdmin acao={excluirBloqueio} botao="Remover" perigo confirmarTexto="Remover este bloqueio e liberar as noites?"><input type="hidden" name="id" value={b.id} /></FormAdmin>
              </li>
            ))}
          </ul>
        ) : <Vazio>Nenhum bloqueio.</Vazio>}
      </Bloco>
    </div>
  );
}
