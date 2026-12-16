// Datas de hospedagem: sempre "datas locais" AAAA-MM-DD, sem hora e sem fuso.
// Toda a aritmética é feita em UTC sobre a meia-noite da data, o que elimina deslocamentos
// de dia causados por fuso horário ou horário de verão. O "hoje" comercial é calculado no
// fuso configurado (padrão America/Sao_Paulo).
// Este módulo é puro (sem acesso a banco) e é usado tanto no servidor quanto nos testes.

export const FUSO_PADRAO = "America/Sao_Paulo";
const RE_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
const DIA_MS = 86_400_000;

export function dataValida(s: unknown): s is string {
  if (typeof s !== "string") return false;
  const m = RE_DATA.exec(s);
  if (!m) return false;
  const [a, me, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (a < 2000 || a > 2100 || me < 1 || me > 12 || d < 1) return false;
  const t = new Date(Date.UTC(a, me - 1, d));
  return t.getUTCFullYear() === a && t.getUTCMonth() === me - 1 && t.getUTCDate() === d;
}

function paraMs(data: string) {
  if (!dataValida(data)) throw new RangeError(`Data inválida: ${data}`);
  const [a, m, d] = data.split("-").map(Number);
  return Date.UTC(a, m - 1, d);
}

const deMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function somarDias(data: string, dias: number) {
  return deMs(paraMs(data) + dias * DIA_MS);
}

// Diferença em dias inteiros (b − a).
export function diferencaDias(a: string, b: string) {
  return Math.round((paraMs(b) - paraMs(a)) / DIA_MS);
}

// Noites ocupadas por uma estadia [checkin, checkout): o dia do checkout NÃO é uma noite.
export function noitesDoPeriodo(checkin: string, checkout: string): string[] {
  const n = diferencaDias(checkin, checkout);
  if (n <= 0) return [];
  return Array.from({ length: n }, (_, i) => somarDias(checkin, i));
}

// 0 = domingo … 6 = sábado.
export function diaDaSemana(data: string) {
  return new Date(paraMs(data)).getUTCDay();
}

// Dois períodos semiabertos [a1, b1) e [a2, b2) se sobrepõem?
export function sobrepoe(a1: string, b1: string, a2: string, b2: string) {
  return a1 < b2 && a2 < b1;
}

// Data e hora atuais no fuso comercial.
export function agoraNoFuso(fuso = FUSO_PADRAO, agora: Date = new Date()) {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(agora);
  const p = (t: string) => partes.find((x) => x.type === t)?.value ?? "00";
  return { data: `${p("year")}-${p("month")}-${p("day")}`, hora: `${p("hour")}:${p("minute")}` };
}

export const hojeNoFuso = (fuso = FUSO_PADRAO, agora?: Date) => agoraNoFuso(fuso, agora).data;

// Minutos desde a meia-noite de "HH:MM".
export function minutosDoDia(hora: string) {
  const m = /^(\d{2}):(\d{2})$/.exec(hora);
  if (!m) throw new RangeError(`Hora inválida: ${hora}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

// Horas (de parede) entre "agora" no fuso e uma data/hora local. Negativo = já passou.
export function horasAte(data: string, hora: string, fuso = FUSO_PADRAO, agora?: Date) {
  const a = agoraNoFuso(fuso, agora);
  const minutos = diferencaDias(a.data, data) * 1440 + minutosDoDia(hora) - minutosDoDia(a.hora);
  return minutos / 60;
}

export function formatarDataCurta(data: string) {
  const [a, m, d] = data.split("-");
  return `${d}/${m}/${a}`;
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
export const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function formatarDataLonga(data: string, comDiaSemana = true) {
  const [a, m, d] = data.split("-").map(Number);
  const base = `${d} de ${MESES[m - 1]} de ${a}`;
  return comDiaSemana ? `${DIAS[diaDaSemana(data)]}, ${base}` : base;
}

export function nomeDoMes(data: string) {
  const [a, m] = data.split("-").map(Number);
  return `${MESES[m - 1]} de ${a}`;
}
