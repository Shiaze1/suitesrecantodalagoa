// Valor em reais por extenso, como nos recibos: 12345 → "cento e vinte e três reais e quarenta e cinco centavos".

const unidades = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const dezenas = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const centenas = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

// 0 a 999
function ate999(n: number): string {
  if (n === 100) return "cem";
  const partes: string[] = [];
  if (n >= 100) partes.push(centenas[Math.floor(n / 100)]);
  const resto = n % 100;
  if (resto >= 20) partes.push(dezenas[Math.floor(resto / 10)] + (resto % 10 ? " e " + unidades[resto % 10] : ""));
  else if (resto > 0) partes.push(unidades[resto]);
  return partes.join(" e ");
}

// Inteiro até 999.999.999
function inteiro(n: number): string {
  if (n === 0) return "zero";
  const grupos = [
    { valor: Math.floor(n / 1_000_000), um: "um milhão", varios: "milhões" },
    { valor: Math.floor(n / 1000) % 1000, um: "mil", varios: "mil" },
    { valor: n % 1000, um: "um", varios: "" },
  ];
  const ditos = grupos
    .filter((g) => g.valor > 0)
    .map((g) => (g.valor === 1 && g.varios !== "" ? g.um : `${ate999(g.valor)}${g.varios ? " " + g.varios : ""}`));
  // "e" antes do último grupo quando ele é menor que 100 ou centena redonda (ex.: "mil e duzentos").
  const ultimo = n % 1000;
  if (ditos.length > 1 && ultimo > 0 && (ultimo < 100 || ultimo % 100 === 0)) {
    return ditos.slice(0, -1).join(" ") + " e " + ditos.at(-1);
  }
  return ditos.join(" ");
}

export function valorPorExtenso(centavos: number) {
  const reais = Math.floor(centavos / 100);
  const cent = centavos % 100;
  const partes: string[] = [];
  if (reais > 0) {
    const milhaoRedondo = reais % 1_000_000 === 0;
    partes.push(`${inteiro(reais)}${milhaoRedondo ? " de" : ""} ${reais === 1 ? "real" : "reais"}`);
  }
  if (cent > 0) partes.push(`${inteiro(cent)} ${cent === 1 ? "centavo" : "centavos"}`);
  return partes.length ? partes.join(" e ") : "zero real";
}
