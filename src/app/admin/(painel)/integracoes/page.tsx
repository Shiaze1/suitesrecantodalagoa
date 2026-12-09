import { rodarAutomacoes } from "@/app/admin/acoes-sistema";
import { FormAdmin } from "@/components/admin/form-admin";
import { Bloco, Cabecalho, Etiqueta, Vazio } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { ultimasExecucoes } from "@/lib/automacoes";
import { remetente } from "@/lib/email";
import { ambiente, enderecoSite } from "@/lib/env";
import { formatarDataHora } from "@/lib/format";
import { pendenciasPagamento, provedor } from "@/lib/pagamento";

export const metadata = { title: "Integrações" };

export default async function Integracoes() {
  await exigirPermissao("configuracao");
  const [amb, endereco, pend, email, execs] = await Promise.all([ambiente(), enderecoSite(), pendenciasPagamento(), remetente(), ultimasExecucoes(40)]);
  let diag: { ok: boolean; texto: string }[] = [];
  let nomeProv = "—";
  try {
    const p = await provedor();
    nomeProv = p.simulado ? "Simulado (sem cobranças reais)" : `${p.nome}${p.credencialTeste ? " — credenciais de TESTE" : ""}`;
    diag = await p.diagnosticar();
  } catch (e) {
    diag = [{ ok: false, texto: e instanceof Error ? e.message : "Provedor indisponível." }];
  }
  return (
    <div className="max-w-5xl space-y-5">
      <Cabecalho titulo="Integrações e diagnóstico" descricao="Credenciais ficam somente nos segredos do Cloudflare (nunca no painel nem no repositório)." />
      <Bloco titulo="Ambiente">
        <p className="text-sm">Ambiente: <Etiqueta cor={amb === "producao" ? "verde" : "ambar"}>{amb}</Etiqueta> · Endereço: <code>{endereco}</code></p>
        <p className="mt-1 text-sm">Webhook do Mercado Pago: <code>{endereco}/api/webhooks/mercadopago</code></p>
      </Bloco>
      <Bloco titulo="Mercado Pago">
        <p className="mb-2 text-sm">Provedor ativo: <b>{nomeProv}</b></p>
        <ul className="space-y-1 text-sm">
          {pend.map((p) => <li key={p}>⚠️ {p}</li>)}
          {diag.map((d) => <li key={d.texto}>{d.ok ? "✅" : "❌"} {d.texto}</li>)}
        </ul>
      </Bloco>
      <Bloco titulo="E-mail">
        <p className="text-sm">{email.configurado ? <>✅ {email.nome}, remetente <code>{email.de}</code></> : "❌ Não configurado: defina RESEND_API_KEY e EMAIL_REMETENTE (domínio verificado). Sem isso, nenhuma mensagem é enviada."}</p>
      </Bloco>
      <Bloco titulo="Automações agendadas" acoes={<FormAdmin acao={rodarAutomacoes} botao="Executar agora" />}>
        <p className="mb-2 text-sm text-suave">O agendador do Cloudflare chama as automações a cada 15 minutos (a expiração de reservas também acontece em cada nova reserva, sem depender do agendador). Cada tarefa roda uma única vez por janela, mesmo com chamadas repetidas.</p>
        {execs.length ? <table className="w-full text-sm"><thead><tr className="text-left text-suave"><th>Tarefa</th><th>Janela</th><th>Início</th><th>Resultado</th></tr></thead>
          <tbody>{execs.map((x) => <tr key={`${x.tarefa}:${x.janela}`} className="border-t border-borda"><td className="py-1">{x.tarefa}</td><td>{x.janela}</td><td>{formatarDataHora(x.iniciado_em)}</td><td className="max-w-md truncate">{x.concluido_em ? x.resultado : <Etiqueta cor="ambar">em andamento/falhou</Etiqueta>}</td></tr>)}</tbody></table> : <Vazio>Nenhuma execução registrada.</Vazio>}
      </Bloco>
    </div>
  );
}
