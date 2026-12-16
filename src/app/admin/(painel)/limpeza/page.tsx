import { atualizarTarefa, mudarStatusSuite, novaTarefa } from "@/app/admin/acoes-operacao";
import { FormAdmin } from "@/components/admin/form-admin";
import { Bloco, Cabecalho, Campo, Etiqueta, Expansivel, Vazio } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco, obterConfigReservas, todas } from "@/lib/db";
import { hojeNoFuso } from "@/lib/hospedagem/datas";
import { listarSuites } from "@/lib/motor/catalogo";
import { STATUS_SUITE } from "@/lib/rotulos";

export const metadata = { title: "Limpeza" };

export default async function Limpeza() {
  await exigirPermissao("limpeza");
  const db = await banco();
  const hoje = hojeNoFuso((await obterConfigReservas()).fuso);
  const [suites, tarefas, chegadas] = await Promise.all([
    listarSuites(db),
    todas<{ id: number; suite_id: number; tipo: string; status: string; prioridade: string; prazo: string | null; observacoes: string; suite: string }>(db, "SELECT t.*, s.numero || ' · ' || s.nome AS suite FROM tarefas_limpeza t JOIN suites s ON s.id = t.suite_id WHERE t.status NOT IN ('concluida','cancelada') ORDER BY CASE t.prioridade WHEN 'urgente' THEN 0 WHEN 'alta' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END, t.prazo"),
    todas<{ suite_id: number }>(db, "SELECT u.suite_id FROM reservas_unidades u JOIN reservas r ON r.id = u.reserva_id WHERE r.checkin = ? AND r.status_reserva = 'confirmada' AND r.status_estadia = 'aguardando'", hoje),
  ]);
  const chegaHoje = new Set(chegadas.map((c) => c.suite_id));
  return (
    <div className="space-y-5">
      <Cabecalho titulo="Limpeza e governança" descricao="Suítes com chegada hoje aparecem primeiro. Ao concluir a tarefa, a suíte fica pronta para o check-in." />
      <Bloco titulo="Tarefas abertas" acoes={
        <Expansivel resumo="+ Nova tarefa">
          <FormAdmin acao={novaTarefa} botao="Criar" className="grid gap-3 sm:grid-cols-4">
            <Campo rotulo="Suíte"><select name="suite_id" className="campo">{suites.map((s) => <option key={s.id} value={s.id}>{s.numero} · {s.nome}</option>)}</select></Campo>
            <Campo rotulo="Tipo"><select name="tipo" className="campo"><option value="limpeza">Limpeza</option><option value="arrumacao">Arrumação</option><option value="inspecao">Inspeção</option></select></Campo>
            <Campo rotulo="Prioridade"><select name="prioridade" className="campo"><option value="normal">Normal</option><option value="alta">Alta</option><option value="urgente">Urgente</option><option value="baixa">Baixa</option></select></Campo>
            <Campo rotulo="Prazo"><input type="date" name="prazo" defaultValue={hoje} className="campo" /></Campo>
          </FormAdmin>
        </Expansivel>
      }>
        {tarefas.length ? (
          <ul className="divide-y divide-borda">
            {[...tarefas].sort((a, b) => Number(chegaHoje.has(b.suite_id)) - Number(chegaHoje.has(a.suite_id))).map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span><strong>{t.suite}</strong> · {t.tipo} {chegaHoje.has(t.suite_id) && <Etiqueta cor="vermelho">chegada hoje</Etiqueta>} <Etiqueta cor={t.prioridade === "urgente" || t.prioridade === "alta" ? "ambar" : "cinza"}>{t.prioridade}</Etiqueta> <Etiqueta cor="azul">{t.status}</Etiqueta>{t.observacoes && <span className="block text-xs text-suave">{t.observacoes}</span>}</span>
                <span className="flex flex-wrap gap-2">
                  {(["iniciar", "inspecao", "concluir"] as const).map((a) => (
                    <FormAdmin key={a} acao={atualizarTarefa} botao={{ iniciar: "Iniciar", inspecao: "Enviar p/ inspeção", concluir: "Concluir (suíte pronta)" }[a]}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="acao" value={a} /></FormAdmin>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        ) : <Vazio>Nenhuma tarefa aberta.</Vazio>}
      </Bloco>
      <Bloco titulo="Estado das suítes">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {suites.map((s) => (
            <div key={s.id} className="rounded-lg border border-borda p-3 text-sm">
              <p className="flex items-center justify-between gap-2"><strong>{s.numero} · {s.nome}</strong><Etiqueta cor={STATUS_SUITE[s.statusOperacional]?.[1]}>{STATUS_SUITE[s.statusOperacional]?.[0]}</Etiqueta></p>
              <FormAdmin acao={mudarStatusSuite} botao="Atualizar" className="mt-2 flex items-end gap-2">
                <input type="hidden" name="suite_id" value={s.id} />
                <select name="status" defaultValue={s.statusOperacional} className="campo" aria-label="Novo status">{Object.entries(STATUS_SUITE).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select>
              </FormAdmin>
            </div>
          ))}
          {!suites.length && <Vazio>Cadastre as suítes primeiro.</Vazio>}
        </div>
      </Bloco>
    </div>
  );
}
