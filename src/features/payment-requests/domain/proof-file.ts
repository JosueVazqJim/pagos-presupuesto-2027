/**
 * Validación del comprobante de pago.
 *
 * El tipo que declara el navegador (File.type) lo controla el cliente y se puede falsificar,
 * por eso también se revisan los primeros bytes del archivo ("número mágico").
 */

/** Vercel limita el cuerpo de las peticiones a 4.5 MB; se deja margen para el resto del formulario. */
export const MAX_PROOF_SIZE_BYTES = 4 * 1024 * 1024;

const SUPPORTED_TYPES: Record<string, { extension: string; signature: number[] }> = {
  "application/pdf": { extension: "pdf", signature: [0x25, 0x50, 0x44, 0x46] }, // %PDF
  "image/png": { extension: "png", signature: [0x89, 0x50, 0x4e, 0x47] },
  "image/jpeg": { extension: "jpg", signature: [0xff, 0xd8, 0xff] },
};

export const ACCEPTED_PROOF_TYPES = Object.keys(SUPPORTED_TYPES).join(",");

export type ProofValidation =
  | { ok: true; extension: string; contentType: string }
  | { ok: false; reason: "EMPTY" | "TOO_LARGE" | "UNSUPPORTED_TYPE" | "CONTENT_MISMATCH" };

export function validateProofFile(file: { size: number; type: string; header: Uint8Array }): ProofValidation {
  if (file.size === 0) return { ok: false, reason: "EMPTY" };
  if (file.size > MAX_PROOF_SIZE_BYTES) return { ok: false, reason: "TOO_LARGE" };

  const supported = SUPPORTED_TYPES[file.type];
  if (!supported) return { ok: false, reason: "UNSUPPORTED_TYPE" };

  const matches = supported.signature.every((byte, index) => file.header[index] === byte);
  if (!matches) return { ok: false, reason: "CONTENT_MISMATCH" };

  return { ok: true, extension: supported.extension, contentType: file.type };
}

export const PROOF_ERROR_MESSAGES: Record<Exclude<ProofValidation, { ok: true }>["reason"], string> = {
  EMPTY: "Adjunta el comprobante de pago.",
  TOO_LARGE: "El comprobante no debe pesar más de 4 MB.",
  UNSUPPORTED_TYPE: "El comprobante debe ser PDF, PNG o JPG.",
  CONTENT_MISMATCH: "El contenido del archivo no corresponde a su tipo.",
};
