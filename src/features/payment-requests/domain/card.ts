/**
 * Número de tarjeta de un proveedor (para transferencias a tarjeta de débito).
 * Se valida con el algoritmo de Luhn, que detecta errores de captura como un dígito
 * equivocado o dos dígitos intercambiados, antes de mandar un pago a la tarjeta incorrecta.
 *
 * Aquí solo vive la lógica pura; el cifrado está en src/lib/card-crypto.ts.
 */

/** Quita espacios y guiones: "4152 3131-2345 6789" → "4152313123456789". */
export function normalizeCardNumber(input: string): string {
  return input.replace(/[\s-]/g, "");
}

/** 15 dígitos (American Express) o 16 (Visa, Mastercard, Carnet), con dígito verificador válido. */
export function isValidCardNumber(cardNumber: string): boolean {
  if (!/^\d{15,16}$/.test(cardNumber)) return false;

  let sum = 0;
  // Desde el último dígito hacia la izquierda, se duplica uno sí y uno no.
  for (let i = 0; i < cardNumber.length; i++) {
    let digit = Number(cardNumber[cardNumber.length - 1 - i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

export function cardLast4(cardNumber: string): string {
  return cardNumber.slice(-4);
}

/** "4152313123456789" → "4152 3131 2345 6789". */
export function formatCardNumber(cardNumber: string): string {
  return cardNumber.replace(/(\d{4})(?=\d)/g, "$1 ");
}

/** Versión enmascarada para quien no necesita el número completo: "•••• 6789". */
export function maskCard(last4: string): string {
  return `•••• ${last4}`;
}
