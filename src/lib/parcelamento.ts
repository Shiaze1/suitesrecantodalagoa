// Parcelamento no cartão (reaproveitado do projeto base).
// No Checkout Pro, os juros de parcelamento são definidos na conta do Mercado Pago; o site NÃO
// acrescenta juros próprios por padrão (jurosMensal = 0), evitando cobrança dupla.

export type OpcaoParcela = { parcelas: number; valorParcela: number; total: number; juros: number; semJuros: boolean };
type Regras = { parcelasMax: number; parcelasSemJuros: number; jurosMensal: number; parcelaMinima: number };

export function calcularParcela(total: number, n: number, cfg: Regras): OpcaoParcela {
  const semJuros = n <= Math.max(1, cfg.parcelasSemJuros) || cfg.jurosMensal <= 0;
  if (semJuros) return { parcelas: n, valorParcela: Math.ceil(total / n), total, juros: 0, semJuros: true };
  const i = cfg.jurosMensal / 100;
  const parcela = Math.ceil((total * i) / (1 - Math.pow(1 + i, -n)));
  return { parcelas: n, valorParcela: parcela, total: parcela * n, juros: parcela * n - total, semJuros: false };
}

export function opcoesParcelamento(total: number, cfg: Regras): OpcaoParcela[] {
  const max = Math.max(1, Math.min(12, Math.floor(cfg.parcelasMax)));
  const lista: OpcaoParcela[] = [];
  for (let n = 1; n <= max; n++) {
    const o = calcularParcela(total, n, cfg);
    if (n > 1 && o.valorParcela < cfg.parcelaMinima) break;
    lista.push(o);
  }
  return lista;
}
