import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Cifrado de números de tarjeta con AES-256-GCM.
 *
 * - La llave (32 bytes en base64) vive en la variable de entorno CARD_ENCRYPTION_KEY, nunca en la
 *   base de datos: quien obtenga un respaldo de la base no puede leer las tarjetas.
 * - GCM además autentica: si alguien altera el texto cifrado, descifrar falla en vez de
 *   devolver un número equivocado.
 * - Cada cifrado usa un IV aleatorio, así que la misma tarjeta produce textos distintos.
 *
 * Formato guardado: "v1.<iv>.<tag>.<texto cifrado>" (base64url). El prefijo de versión permite
 * rotar la llave o cambiar de algoritmo más adelante sin ambigüedad.
 *
 * No usa "server-only" porque también lo importan los seeds (Node fuera de Next.js). Aun así,
 * solo debe llamarse desde código de servidor: la llave no existe en el navegador.
 *
 * ¡Si se pierde la llave, las tarjetas guardadas no se pueden recuperar!
 */

const VERSION = "v1";
const IV_BYTES = 12;

function getKey(): Buffer {
  const encoded = process.env.CARD_ENCRYPTION_KEY;
  if (!encoded) throw new Error("Falta la variable de entorno CARD_ENCRYPTION_KEY");
  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32) {
    throw new Error("CARD_ENCRYPTION_KEY debe ser de 32 bytes en base64 (openssl rand -base64 32)");
  }
  return key;
}

export function encryptCardNumber(cardNumber: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", getKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(cardNumber, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv, tag, ciphertext].map((part) => (typeof part === "string" ? part : part.toString("base64url"))).join(".");
}

export function decryptCardNumber(payload: string): string {
  const [version, iv, tag, ciphertext] = payload.split(".");
  if (version !== VERSION || !iv || !tag || !ciphertext) {
    throw new Error("Formato de tarjeta cifrada no reconocido");
  }
  const decipher = createDecipheriv("aes-256-gcm", getKey(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8");
}
