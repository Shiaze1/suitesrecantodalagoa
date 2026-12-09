import Link from "next/link";
import { Bloco, Cabecalho } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { pendenciasConfiguracao } from "@/lib/painel";

export const metadata = { title: "Primeiros passos" };

const ROTEIRO: [string, string, string][] = [
  ["Dados do estabelecimento", "Nome, contatos, endereço, CNPJ/Cadastur (se houver).", "/admin/site"],
  ["Equipe", "Crie um usuário para cada pessoa e troque a senha inicial.", "/admin/usuarios"],
  ["Categorias e comodidades", "Ative só as comodidades que existem de verdade.", "/admin/categorias"],
  ["Suítes", "Cadastre cada suíte real com capacidade, preço base e fotos.", "/admin/suites"],
  ["Tarifas", "Temporadas, feriados, preços por dia da semana e restrições.", "/admin/tarifas"],
  ["Regras de reserva", "Horários, modelo de pagamento, parcelas, crianças e taxas.", "/admin/configuracoes"],
  ["Políticas", "Cancelamento, regras da casa, privacidade e termos (revisão jurídica recomendada).", "/admin/politicas"],
  ["Pagamentos e e-mail", "Configure segredos do Mercado Pago e do Resend no Cloudflare e confira o diagnóstico.", "/admin/integracoes"],
  ["Fotos e aparência", "Envie fotos reais, escolha o tema, revise a prévia e publique.", "/admin/aparencia"],
  ["Teste completo", "Em homologação: reserve, pague (simulado/teste), confira voucher, check-in e check-out.", "/admin/reservas"],
  ["Publicação", "Abra as vendas e publique o site.", "/admin/site"],
];

export default async function PrimeirosPassos() {
  await exigirPermissao("painel");
  const pend = await pendenciasConfiguracao();
  return (
    <div className="max-w-4xl space-y-5">
      <Cabecalho titulo="Primeiros passos" descricao="Roteiro para colocar a Suítes Recanto da Lagoa no ar com dados reais. Nada fictício é exibido aos hóspedes." />
      <Bloco titulo={pend.length ? `Pendências (${pend.length})` : "Sem pendências"}>
        {pend.length ? <ul className="space-y-1 text-sm">{pend.map((p) => <li key={p.texto}>{p.grave ? "🔴" : "🟡"} <Link className="link" href={p.href}>{p.texto}</Link></li>)}</ul> : <p className="text-sm">Configuração essencial concluída.</p>}
      </Bloco>
      <Bloco titulo="Roteiro">
        <ol className="space-y-3">{ROTEIRO.map(([t, d, h], i) => (
          <li key={t} className="flex gap-3"><span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primaria text-sm font-bold text-[var(--t-primaria-contraste)]">{i + 1}</span><div><Link className="link font-semibold" href={h}>{t}</Link><p className="text-sm text-suave">{d}</p></div></li>
        ))}</ol>
      </Bloco>
    </div>
  );
}
