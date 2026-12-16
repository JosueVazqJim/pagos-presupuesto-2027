/**
 * CLABE interbancaria: 18 dígitos = banco (3) + plaza (3) + cuenta (11) + dígito verificador (1).
 * El dígito verificador detecta errores de captura antes de mandar un pago a una cuenta equivocada.
 */

const CLABE_WEIGHTS = [3, 7, 1];

const BANKS_BY_CODE: Record<string, string> = {
  "002": "Banamex",
  "012": "BBVA",
  "014": "Santander",
  "021": "HSBC",
  "030": "BanBajío",
  "036": "Inbursa",
  "044": "Scotiabank",
  "072": "Banorte",
  "127": "Azteca",
  "137": "BanCoppel",
};

export function calculateClabeCheckDigit(first17Digits: string): number {
  const sum = [...first17Digits].reduce(
    (total, digit, index) => total + ((Number(digit) * CLABE_WEIGHTS[index % 3]) % 10),
    0,
  );
  return (10 - (sum % 10)) % 10;
}

export function isValidClabe(clabe: string): boolean {
  if (!/^\d{18}$/.test(clabe)) return false;
  return calculateClabeCheckDigit(clabe.slice(0, 17)) === Number(clabe[17]);
}

/** Banco a partir de los tres primeros dígitos, o null si no está en el catálogo. */
export function bankFromClabe(clabe: string): string | null {
  return BANKS_BY_CODE[clabe.slice(0, 3)] ?? null;
}
