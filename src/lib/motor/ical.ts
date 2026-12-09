// iCal (RFC 5545) — exportação da ocupação de uma suíte e leitura de calendários externos.
// Não é integração oficial com Booking/Airbnb: é a troca padrão de calendários por URL.
// A sincronização por iCal NÃO é instantânea; o painel exibe esse aviso.

import { dataValida, somarDias } from "../hospedagem/datas.ts";

export type EventoIcal = { uid: string; inicio: string; fim: string; resumo: string };

const escapar = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const semHifen = (d: string) => d.replace(/-/g, "");

function dobrar(linha: string) {
  // Linhas de no máximo 75 octetos (aproximação por caracteres; conteúdo é ASCII na prática).
  const partes: string[] = [];
  let resto = linha;
  while (resto.length > 75) {
    partes.push(resto.slice(0, 75));
    resto = " " + resto.slice(75);
  }
  partes.push(resto);
  return partes.join("\r\n");
}

// Exporta períodos ocupados sem dados pessoais (apenas "Indisponível").
export function gerarIcal(nomeCalendario: string, periodos: { uid: string; inicio: string; fim: string }[], carimbo: string) {
  const dt = carimbo.replace(/[-:]/g, "").replace(/\.\d+/, "");
  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Suites Recanto da Lagoa//Reservas//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapar(nomeCalendario)}`,
    ...periodos.flatMap((p) => [
      "BEGIN:VEVENT",
      `UID:${escapar(p.uid)}`,
      `DTSTAMP:${dt}`,
      `DTSTART;VALUE=DATE:${semHifen(p.inicio)}`,
      `DTEND;VALUE=DATE:${semHifen(p.fim)}`,
      "SUMMARY:Indisponível",
      "TRANSP:OPAQUE",
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];
  return linhas.map(dobrar).join("\r\n") + "\r\n";
}

// Agrupa noites consecutivas em períodos [inicio, fim).
export function agruparNoites(noites: string[]) {
  const ord = [...new Set(noites)].sort();
  const out: { inicio: string; fim: string }[] = [];
  for (const n of ord) {
    const ult = out.at(-1);
    if (ult && ult.fim === n) ult.fim = somarDias(n, 1);
    else out.push({ inicio: n, fim: somarDias(n, 1) });
  }
  return out;
}

function dataIcal(valor: string): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(valor.trim());
  if (!m) return null;
  const d = `${m[1]}-${m[2]}-${m[3]}`;
  return dataValida(d) ? d : null;
}

// Lê VEVENTs com data de início/fim. Eventos sem DTEND ocupam uma noite. Ignora cancelados.
export function lerIcal(texto: string, maxEventos = 2000): EventoIcal[] {
  const linhas = texto.replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "").split(/\r?\n/);
  const eventos: EventoIcal[] = [];
  let atual: Record<string, string> | null = null;
  for (const l of linhas) {
    if (l === "BEGIN:VEVENT") atual = {};
    else if (l === "END:VEVENT" && atual) {
      const inicio = atual.DTSTART ? dataIcal(atual.DTSTART) : null;
      let fim = atual.DTEND ? dataIcal(atual.DTEND) : null;
      if (inicio && (!fim || fim <= inicio)) fim = somarDias(inicio, 1);
      if (inicio && fim && atual.STATUS?.toUpperCase() !== "CANCELLED") {
        eventos.push({ uid: (atual.UID || `${inicio}-${fim}`).slice(0, 200), inicio, fim, resumo: (atual.SUMMARY ?? "").slice(0, 120) });
        if (eventos.length >= maxEventos) break;
      }
      atual = null;
    } else if (atual) {
      const i = l.indexOf(":");
      if (i > 0) {
        const nome = l.slice(0, i).split(";")[0].toUpperCase();
        if (!(nome in atual)) atual[nome] = l.slice(i + 1);
      }
    }
  }
  return eventos;
}

// Proteção contra SSRF: só HTTPS, sem credenciais, sem IP literal, sem nomes internos, porta padrão.
export function urlIcalPermitida(bruta: string): URL | null {
  let u: URL;
  try {
    u = new URL(bruta.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) return null;
  const h = u.hostname.toLowerCase();
  if (!h.includes(".") || /^[\d.]+$/.test(h) || h.includes(":") || h.startsWith("[")) return null;
  if (/(^|\.)(localhost|local|internal|intranet|lan|home|corp|workers\.dev)$/.test(h)) return null;
  return u;
}
