/**
 * The currencies whose smallest unit is the unit itself (no cents): a provider takes their amounts whole — ¥1200 is
 * 1200, never 120000.
 */
const ZERO_DECIMAL = new Set([
  'BIF',
  'CLP',
  'DJF',
  'GNF',
  'JPY',
  'KMF',
  'KRW',
  'MGA',
  'PYG',
  'RWF',
  'UGX',
  'VND',
  'VUV',
  'XAF',
  'XOF',
  'XPF'
]);

const decimalsOf = (currency: string): number => (ZERO_DECIMAL.has(currency.toUpperCase()) ? 0 : 2);

/** An amount in the currency's units as its smallest unit — `12.5 EUR` is `1250` — refused when it does not divide. */
export const minorUnits = (amount: number, currency: string): number => {
  const factor = 10 ** decimalsOf(currency);
  const minor = Math.round(amount * factor);
  if (Math.abs(minor - amount * factor) > 1e-6) {
    throw new Error(`${String(amount)} ${currency} is not an amount of ${currency}: it has no fractions of a unit`);
  }

  return minor;
};

/** An amount written as a provider that takes decimals wants it: `12.00`, `1200` for yen. */
export const decimalAmount = (amount: number, currency: string): string => amount.toFixed(decimalsOf(currency));
