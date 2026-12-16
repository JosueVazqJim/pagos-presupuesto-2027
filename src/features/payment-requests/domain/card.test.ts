import { describe, expect, it } from "vitest";
import { cardLast4, formatCardNumber, isValidCardNumber, maskCard, normalizeCardNumber } from "./card";

describe("normalizeCardNumber", () => {
  it("quita espacios y guiones", () => {
    expect(normalizeCardNumber(" 4111 1111-1111 1111 ")).toBe("4111111111111111");
  });
});

describe("isValidCardNumber", () => {
  it.each([
    ["Visa de prueba", "4111111111111111"],
    ["Mastercard de prueba", "5555555555554444"],
    ["American Express de prueba (15 dígitos)", "378282246310005"],
  ])("acepta %s", (_label, cardNumber) => {
    expect(isValidCardNumber(cardNumber)).toBe(true);
  });

  it("rechaza un dígito equivocado", () => {
    expect(isValidCardNumber("4111111111111112")).toBe(false);
  });

  it("rechaza dos dígitos intercambiados", () => {
    // 5555555555554444 con el "5" y el "4" de las posiciones 12 y 13 intercambiados.
    expect(isValidCardNumber("5555555555545444")).toBe(false);
  });

  it("rechaza longitudes fuera de 15–16 y caracteres no numéricos", () => {
    expect(isValidCardNumber("411111111111")).toBe(false);
    expect(isValidCardNumber("41111111111111111")).toBe(false);
    expect(isValidCardNumber("4111 1111 1111 1111")).toBe(false);
    expect(isValidCardNumber("")).toBe(false);
  });
});

describe("formato", () => {
  it("agrupa de cuatro en cuatro", () => {
    expect(formatCardNumber("4111111111111111")).toBe("4111 1111 1111 1111");
    expect(formatCardNumber("378282246310005")).toBe("3782 8224 6310 005");
  });

  it("enmascara con los últimos cuatro dígitos", () => {
    expect(cardLast4("5555555555554444")).toBe("4444");
    expect(maskCard("4444")).toBe("•••• 4444");
  });
});
