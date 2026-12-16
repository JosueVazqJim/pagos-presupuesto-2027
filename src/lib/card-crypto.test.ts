import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { decryptCardNumber, encryptCardNumber } from "./card-crypto";

const CARD = "4111111111111111";
const originalKey = process.env.CARD_ENCRYPTION_KEY;

beforeEach(() => {
  process.env.CARD_ENCRYPTION_KEY = randomBytes(32).toString("base64");
});

afterEach(() => {
  process.env.CARD_ENCRYPTION_KEY = originalKey;
});

describe("cifrado de tarjetas", () => {
  it("descifra lo que cifra", () => {
    expect(decryptCardNumber(encryptCardNumber(CARD))).toBe(CARD);
  });

  it("no deja el número a la vista en el texto guardado", () => {
    const payload = encryptCardNumber(CARD);
    expect(payload).not.toContain(CARD);
    expect(payload.startsWith("v1.")).toBe(true);
  });

  it("produce un texto distinto cada vez (IV aleatorio)", () => {
    expect(encryptCardNumber(CARD)).not.toBe(encryptCardNumber(CARD));
  });

  it("falla si el texto cifrado fue alterado", () => {
    const [version, iv, tag, ciphertext] = encryptCardNumber(CARD).split(".");
    const flipped = Buffer.from(ciphertext, "base64url");
    flipped[0] ^= 1;
    expect(() => decryptCardNumber([version, iv, tag, flipped.toString("base64url")].join("."))).toThrow();
  });

  it("falla con otra llave", () => {
    const payload = encryptCardNumber(CARD);
    process.env.CARD_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    expect(() => decryptCardNumber(payload)).toThrow();
  });

  it("exige una llave de 32 bytes", () => {
    process.env.CARD_ENCRYPTION_KEY = randomBytes(16).toString("base64");
    expect(() => encryptCardNumber(CARD)).toThrow(/32 bytes/);
    delete process.env.CARD_ENCRYPTION_KEY;
    expect(() => encryptCardNumber(CARD)).toThrow(/CARD_ENCRYPTION_KEY/);
  });
});
