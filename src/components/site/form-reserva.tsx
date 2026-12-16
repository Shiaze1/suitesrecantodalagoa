"use client";

import Link from "next/link";
import { useActionState } from "react";
import { criarReservaSite, type EstadoForm } from "@/app/(site)/actions";

type Props = { ocultos: [string, string][]; totalVisto: number; politicas: { slug: string; titulo: string }[]; exigeDocumento: boolean; antecipado: number };

export function FormReserva({ ocultos, totalVisto, politicas, exigeDocumento, antecipado }: Props) {
  const [estado, enviar, enviando] = useActionState<EstadoForm, FormData>(criarReservaSite, {});
  const c = estado.campos ?? {};
  return (
    <form action={enviar} className="space-y-5" noValidate>
      {ocultos.map(([k, v], i) => <input key={`${k}${i}`} type="hidden" name={k} value={v} />)}
      <input type="hidden" name="total_visto" value={totalVisto} />
      <div aria-hidden className="absolute -left-[9999px]"><label>Não preencha<input name="site_url" tabIndex={-1} autoComplete="off" /></label></div>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-xl font-titulo">Responsável pela reserva</legend>
        <label className="sm:col-span-2"><span className="rotulo">Nome completo</span><input name="nome" className="campo mt-1" autoComplete="name" required defaultValue={c.nome} /></label>
        <label><span className="rotulo">E-mail</span><input name="email" type="email" className="campo mt-1" autoComplete="email" required defaultValue={c.email} /><span className="dica">O voucher é enviado para este e-mail.</span></label>
        <label><span className="rotulo">WhatsApp / telefone</span><input name="telefone" type="tel" className="campo mt-1" autoComplete="tel" required defaultValue={c.telefone} placeholder="(00) 00000-0000" /></label>
        <label><span className="rotulo">Documento {exigeDocumento ? "" : "(opcional)"}</span>
          <select name="documentoTipo" className="campo mt-1" defaultValue={c.documentoTipo || "cpf"}><option value="cpf">CPF</option><option value="passaporte">Passaporte</option><option value="rg">RG</option><option value="outro">Outro</option></select>
        </label>
        <label><span className="rotulo">Número do documento</span><input name="documento" className="campo mt-1" defaultValue={c.documento} required={exigeDocumento} /></label>
        <label className="sm:col-span-2"><span className="rotulo">Observações (opcional)</span><textarea name="observacoes" rows={3} maxLength={1000} className="campo mt-1" defaultValue={c.observacoes} placeholder="Horário previsto de chegada, pedidos especiais…" /></label>
      </fieldset>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="aceite" className="mt-1 size-5 shrink-0" required />
        <span>
          Li e aceito {politicas.length ? politicas.map((p, i) => <span key={p.slug}>{i > 0 && (i === politicas.length - 1 ? " e " : ", ")}<Link href={`/politicas/${p.slug}`} target="_blank" className="link">{p.titulo.toLowerCase()}</Link></span>) : "as condições da hospedagem"}. Meus dados serão usados para gerenciar a reserva, conforme a <Link href="/politicas/privacidade" target="_blank" className="link">política de privacidade</Link>.
        </span>
      </label>
      {estado.erro && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-800">{estado.erro}</p>}
      <button type="submit" disabled={enviando} className="botao-destaque w-full text-base">
        {enviando ? "Reservando as datas…" : antecipado > 0 ? "Continuar para o pagamento" : "Confirmar reserva"}
      </button>
      <p className="text-center text-xs text-suave">As datas ficam bloqueadas para você por tempo limitado enquanto o pagamento é concluído.</p>
    </form>
  );
}
