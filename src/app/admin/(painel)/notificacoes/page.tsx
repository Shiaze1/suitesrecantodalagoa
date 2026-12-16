import { enviarEmailTeste, salvarModelo } from "@/app/admin/acoes-sistema";
import { FormAdmin } from "@/components/admin/form-admin";
import { Bloco, Cabecalho, Campo, Etiqueta, Expansivel, Vazio } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco, lerConfigBruta, todas } from "@/lib/db";
import { formatarDataHora } from "@/lib/format";
import { MODELOS_PADRAO, TIPOS_MODELO, VARIAVEIS, type Modelo, type TipoModelo } from "@/lib/modelos-mensagem";

export const metadata = { title: "Notificações" };
type N = { id: number; tipo: string; destinatario: string; assunto: string; status: string; erro: string | null; tentativas: number; criado_em: string };

export default async function Notificacoes() {
  const u = await exigirPermissao("configuracao");
  const db = await banco();
  const [salvos, recentes] = await Promise.all([
    lerConfigBruta<Partial<Record<TipoModelo, Modelo>>>(db, "modelos_mensagem"),
    todas<N>(db, "SELECT id, tipo, destinatario, assunto, status, erro, tentativas, criado_em FROM notificacoes ORDER BY id DESC LIMIT 50"),
  ]);
  return (
    <div className="max-w-5xl space-y-5">
      <Cabecalho titulo="Modelos de mensagens" descricao="Use apenas as variáveis listadas, entre chaves duplas: {{nome}}. Todo conteúdo é enviado como texto (sem HTML)." />
      <Bloco titulo="Variáveis disponíveis"><ul className="grid gap-1 text-sm sm:grid-cols-2">{Object.entries(VARIAVEIS).map(([k, v]) => <li key={k}><code>{`{{${k}}}`}</code> — {v}</li>)}</ul></Bloco>
      {(Object.entries(TIPOS_MODELO) as [TipoModelo, string][]).map(([tipo, nome]) => {
        const m = salvos?.[tipo] ?? MODELOS_PADRAO[tipo];
        return (
          <Bloco key={tipo} titulo={nome} acoes={salvos?.[tipo] ? <Etiqueta cor="azul">personalizado</Etiqueta> : <Etiqueta>padrão</Etiqueta>}>
            <Expansivel resumo="Editar">
              <FormAdmin acao={salvarModelo} className="space-y-3">
                <input type="hidden" name="tipo" value={tipo} />
                <Campo rotulo="Assunto"><input name="assunto" defaultValue={m.assunto} className="campo" /></Campo>
                <Campo rotulo="Texto"><textarea name="corpo" defaultValue={m.corpo} rows={8} className="campo font-mono text-sm" /></Campo>
              </FormAdmin>
              {salvos?.[tipo] && <FormAdmin acao={salvarModelo} botao="Restaurar padrão" perigo className="mt-2"><input type="hidden" name="tipo" value={tipo} /><input type="hidden" name="restaurar" value="1" /></FormAdmin>}
            </Expansivel>
          </Bloco>
        );
      })}
      <Bloco titulo="Testar envio">
        <FormAdmin acao={enviarEmailTeste} botao="Enviar teste" className="flex flex-wrap items-end gap-3"><Campo rotulo="Para"><input type="email" name="para" defaultValue={u.email ?? ""} className="campo" /></Campo></FormAdmin>
      </Bloco>
      <Bloco titulo="Envios recentes">
        {recentes.length ? <table className="w-full text-sm"><thead><tr className="text-left text-suave"><th>Data</th><th>Tipo</th><th>Para</th><th>Status</th></tr></thead>
          <tbody>{recentes.map((n) => <tr key={n.id} className="border-t border-borda"><td className="py-1">{formatarDataHora(n.criado_em)}</td><td>{TIPOS_MODELO[n.tipo as TipoModelo] ?? n.tipo}</td><td>{n.destinatario}</td><td><Etiqueta cor={n.status === "enviado" ? "verde" : n.status === "falhou" ? "vermelho" : "cinza"}>{n.status}</Etiqueta>{n.erro && <span className="ml-1 text-xs text-suave">{n.erro.slice(0, 80)}</span>}</td></tr>)}</tbody></table> : <Vazio>Nenhum envio.</Vazio>}
      </Bloco>
    </div>
  );
}
