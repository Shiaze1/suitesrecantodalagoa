import { atualizarManutencao, novaManutencao } from "@/app/admin/acoes-operacao";
import { FormAdmin } from "@/components/admin/form-admin";
import { Bloco, Cabecalho, Campo, Etiqueta, Interruptor, Vazio } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco, todas } from "@/lib/db";
import { formatarDataHora, formatarPreco } from "@/lib/format";
import { listarSuites } from "@/lib/motor/catalogo";

export const metadata = { title: "Manutenção" };

export default async function Manutencao() {
  await exigirPermissao("manutencao");
  const db = await banco();
  const [suites, lista] = await Promise.all([
    listarSuites(db),
    todas<{ id: number; titulo: string; descricao: string; prioridade: string; status: string; inicio: string | null; fim: string | null; custo: number | null; suite: string; criado_em: string; bloqueio_id: number | null }>(db, "SELECT m.*, s.numero || ' · ' || s.nome AS suite FROM manutencoes m JOIN suites s ON s.id = m.suite_id ORDER BY CASE m.status WHEN 'aberta' THEN 0 WHEN 'em_andamento' THEN 1 ELSE 2 END, m.id DESC LIMIT 100"),
  ]);
  return (
    <div className="space-y-5">
      <Cabecalho titulo="Manutenção" descricao="Ao informar um período, as noites são bloqueadas no inventário e a suíte não pode ser vendida. Conflitos com reservas são mostrados antes de bloquear." />
      <Bloco titulo="Registrar manutenção">
        <FormAdmin acao={novaManutencao} botao="Registrar" className="grid gap-3 sm:grid-cols-3">
          <Campo rotulo="Suíte"><select name="suite_id" className="campo">{suites.map((s) => <option key={s.id} value={s.id}>{s.numero} · {s.nome}</option>)}</select></Campo>
          <Campo rotulo="Título"><input name="titulo" className="campo" /></Campo>
          <Campo rotulo="Prioridade"><select name="prioridade" className="campo"><option value="normal">Normal</option><option value="alta">Alta</option><option value="urgente">Urgente</option><option value="baixa">Baixa</option></select></Campo>
          <Campo rotulo="Bloquear de (opcional)"><input type="date" name="inicio" className="campo" /></Campo>
          <Campo rotulo="Até (exclusivo)"><input type="date" name="fim" className="campo" /></Campo>
          <Campo rotulo="Descrição"><input name="descricao" className="campo" /></Campo>
          <Interruptor nome="marcar_suite" rotulo="Marcar a suíte como em manutenção agora" />
          <Interruptor nome="interditar" rotulo="Interdição (impede uso total)" />
        </FormAdmin>
      </Bloco>
      <Bloco titulo="Manutenções">
        {lista.length ? (
          <ul className="divide-y divide-borda text-sm">
            {lista.map((m) => (
              <li key={m.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <span><strong>{m.suite}</strong> · {m.titulo} <Etiqueta cor={m.status === "concluida" ? "verde" : m.status === "cancelada" ? "cinza" : "ambar"}>{m.status}</Etiqueta> <Etiqueta>{m.prioridade}</Etiqueta>
                  <span className="block text-xs text-suave">{m.inicio ? `Bloqueio ${m.inicio} → ${m.fim}` : "Sem bloqueio"} · aberta em {formatarDataHora(m.criado_em)}{m.custo ? ` · custo ${formatarPreco(m.custo)}` : ""}</span>
                  {m.descricao && <span className="block text-xs">{m.descricao}</span>}
                </span>
                {m.status !== "concluida" && m.status !== "cancelada" && (
                  <FormAdmin acao={atualizarManutencao} botao="Atualizar" className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="id" value={m.id} />
                    <select name="status" defaultValue={m.status} className="campo w-40" aria-label="Status"><option value="aberta">Aberta</option><option value="em_andamento">Em andamento</option><option value="concluida">Concluída</option><option value="cancelada">Cancelada</option></select>
                    <input name="custo" placeholder="Custo R$" className="campo w-28" aria-label="Custo" />
                    <Interruptor nome="liberar" rotulo="Liberar suíte/bloqueio" marcado />
                  </FormAdmin>
                )}
              </li>
            ))}
          </ul>
        ) : <Vazio>Nenhuma manutenção registrada.</Vazio>}
      </Bloco>
    </div>
  );
}
