/**
 * Manejo de dinero en centavos (enteros) para evitar errores de punto flotante:
 * en JavaScript, 0.1 + 0.2 !== 0.3.
 */

export const DEFAULT_VAT_RATE_PERCENT = 16;

const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;

/** Convierte un monto en texto ("1234.5") a centavos (123450). Rechaza formatos ambiguos. */
export function toCents(amount: string): number {
  const normalized = amount.trim();
  if (!AMOUNT_PATTERN.test(normalized)) {
    throw new Error(`Monto inválido: "${amount}"`);
  }
  const [pesos, decimals = ""] = normalized.split(".");
  return Number(pesos) * 100 + Number(decimals.padEnd(2, "0"));
}

/** Convierte centavos a texto con dos decimales, el formato que espera Postgres para Decimal. */
export function fromCents(cents: number): string {
  if (!Number.isSafeInteger(cents)) throw new Error(`Centavos inválidos: ${cents}`);
  const sign = cents < 0 ? "-" : "";
  const absolute = Math.abs(cents);
  return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, "0")}`;
}

/** IVA redondeado al centavo. */
export function calculateTax(subtotalCents: number, ratePercent = DEFAULT_VAT_RATE_PERCENT): number {
  return Math.round((subtotalCents * ratePercent) / 100);
}

export type Totals = { subtotalCents: number; taxCents: number; totalCents: number };

export function calculateTotals(subtotalCents: number, ratePercent = DEFAULT_VAT_RATE_PERCENT): Totals {
  const taxCents = calculateTax(subtotalCents, ratePercent);
  return { subtotalCents, taxCents, totalCents: subtotalCents + taxCents };
}

const currencyFormatter = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

/** Formato para mostrar en pantalla: $1,234.50 */
export function formatCurrency(cents: number): string {
  return currencyFormatter.format(cents / 100);
}
