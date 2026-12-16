import { describe, expect, it } from "vitest";
import { bankFromClabe, calculateClabeCheckDigit, isValidClabe } from "./clabe";

describe("isValidClabe", () => {
  it.each(["002180001234567896", "012180002345678906", "072180004567890128"])("acepta la CLABE válida %s", (clabe) => {
    expect(isValidClabe(clabe)).toBe(true);
  });

  it("rechaza un dígito verificador incorrecto", () => {
    expect(isValidClabe("002180001234567890")).toBe(false);
  });

  it("detecta un dígito mal capturado", () => {
    expect(isValidClabe("002180001234567796")).toBe(false);
  });

  it.each(["00218000123456789", "0021800012345678961", "00218000123456789A", ""])("rechaza la longitud o formato de %j", (clabe) => {
    expect(isValidClabe(clabe)).toBe(false);
  });
});

describe("calculateClabeCheckDigit", () => {
  it("calcula el dígito verificador", () => {
    expect(calculateClabeCheckDigit("00218000123456789")).toBe(6);
  });
});

describe("bankFromClabe", () => {
  it("obtiene el banco de los tres primeros dígitos", () => {
    expect(bankFromClabe("012180002345678906")).toBe("BBVA");
    expect(bankFromClabe("072180004567890128")).toBe("Banorte");
  });

  it("devuelve null para un banco fuera del catálogo", () => {
    expect(bankFromClabe("999180001234567890")).toBeNull();
  });
});
