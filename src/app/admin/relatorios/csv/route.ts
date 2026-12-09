import { auditar } from "@/lib/auditoria";
import { usuarioDaSessao } from "@/lib/auth";
import { banco, todas } from "@/lib/db";
import { inicioISO, lerPeriodo } from "@/lib/periodo";

// Exportação CSV (UTF-8 com BOM, separador ;) para planilhas. Exige permissão e é auditada (contém dados pessoais).
const celula = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // evita injeção de fórmulas em planilhas
  return /[;"\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
const reais = (c: number | null) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));

export async function GET(req: Request) {
  const u = await usuarioDaSessao();
  if (!u || !u.permissoes.includes("financeiro.ver")) return new Response("Sem permissão", { status: 403 });
  const url = new URL(req.url);
  const { inicio, fim } = lerPeriodo(Object.fromEntries(url.searchParams));
  const tipo = url.searchParams.get("tipo");
  const db = await banco();
  let cab: string[] = [];
  let linhas: unknown[][] = [];
  if (tipo === "reservas") {
    const r = await todas<Record<string, string | number | null>>(db, `SELECT r.codigo, r.checkin, r.checkout, r.noites, r.status_reserva, r.status_pagamento, r.status_estadia, r.tipo, c.nome AS canal, h.nome, r.adultos, r.criancas, r.total, r.valor_pago, r.cupom_codigo, r.criada_em
      FROM reservas r JOIN hospedes h ON h.id = r.hospede_id JOIN canais_reserva c ON c.id = r.canal_id WHERE r.checkin >= ? AND r.checkin < ? ORDER BY r.checkin`, inicio, fim);
    cab = ["Código", "Entrada", "Saída", "Noites", "Reserva", "Pagamento", "Estadia", "Tipo", "Canal", "Hóspede", "Adultos", "Crianças", "Total (R$)", "Pago (R$)", "Cupom", "Criada em"];
    linhas = r.map((x) => [x.codigo, x.checkin, x.checkout, x.noites, x.status_reserva, x.status_pagamento, x.status_estadia, x.tipo, x.canal, x.nome, x.adultos, x.criancas, reais(x.total as number), reais(x.valor_pago as number), x.cupom_codigo, x.criada_em]);
  } else if (tipo === "pagamentos") {
    const r = await todas<Record<string, string | number | null>>(db, `SELECT p.referencia, r.codigo, p.provedor, p.metodo, p.status, p.valor, p.valor_recebido, p.valor_estornado, p.taxa_provedor, p.parcelas, p.criado_em, p.pago_em, p.registrado_por
      FROM pagamentos p JOIN reservas r ON r.id = p.reserva_id WHERE p.criado_em >= ? AND p.criado_em < ? ORDER BY p.criado_em`, inicioISO(inicio), inicioISO(fim));
    cab = ["Referência", "Reserva", "Provedor", "Forma", "Status", "Valor (R$)", "Recebido (R$)", "Estornado (R$)", "Taxa (R$)", "Parcelas", "Criado em", "Pago em", "Registrado por"];
    linhas = r.map((x) => [x.referencia, x.codigo, x.provedor, x.metodo, x.status, reais(x.valor as number), reais(x.valor_recebido as number), reais(x.valor_estornado as number), reais(x.taxa_provedor as number | null), x.parcelas, x.criado_em, x.pago_em, x.registrado_por]);
  } else if (tipo === "hospedes") {
    if (!u.permissoes.includes("hospedes.dados")) return new Response("Sem permissão para dados pessoais", { status: 403 });
    const r = await todas<Record<string, string | number | null>>(db, `SELECT h.nome, h.email, h.telefone, h.nacionalidade, h.consentimento_marketing, COUNT(r.id) AS reservas, MAX(r.checkin) AS ultima
      FROM hospedes h JOIN reservas r ON r.hospede_id = h.id WHERE r.checkin >= ? AND r.checkin < ? AND h.anonimizado_em IS NULL GROUP BY h.id ORDER BY h.nome`, inicio, fim);
    cab = ["Nome", "E-mail", "Telefone", "Nacionalidade", "Aceita marketing", "Reservas no período", "Última entrada"];
    linhas = r.map((x) => [x.nome, x.email, x.telefone, x.nacionalidade, x.consentimento_marketing ? "sim" : "não", x.reservas, x.ultima]);
  } else return new Response("Tipo inválido", { status: 400 });
  await auditar({ tipo: "usuario", id: u.id, nome: u.nome }, "relatorio.exportar", tipo, undefined, { inicio, fim, linhas: linhas.length });
  const corpo = "﻿" + [cab, ...linhas].map((l) => l.map(celula).join(";")).join("\r\n");
  return new Response(corpo, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${tipo}-${inicio}-a-${fim}.csv"`, "cache-control": "no-store" } });
}
