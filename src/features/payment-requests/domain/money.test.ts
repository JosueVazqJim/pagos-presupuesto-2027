import { describe, expect, it } from "vitest";
import { calculateTax, calculateTotals, formatCurrency, fromCents, toCents } from "./money";

describe("toCents", () => {
  it.each([
    ["1234", 123_400],
    ["1234.5", 123_450],
    ["1234.56", 123_456],
    ["0.01", 1],
  ])("convierte %s a %i centavos", (amount, cents) => {
    expect(toCents(amount)).toBe(cents);
  });

  it("evita errores de punto flotante", () => {
    expect(toCents("0.1") + toCents("0.2")).toBe(toCents("0.3"));
  });

  it.each(["", "abc", "12.345", "-5", "1,000.00", "1e3"])("rechaza el formato inválido %j", (amount) => {
    expect(() => toCents(amount)).toThrow();
  });
});

describe("fromCents", () => {
  it("convierte centavos al formato decimal de la base de datos", () => {
    expect(fromCents(123_456)).toBe("1234.56");
    expect(fromCents(5)).toBe("0.05");
    expect(fromCents(100)).toBe("1.00");
  });

  it("es el inverso de toCents", () => {
    expect(fromCents(toCents("18500.03"))).toBe("18500.03");
  });
});

describe("calculateTax y calculateTotals", () => {
  it("calcula el IVA del 16 % por defecto", () => {
    expect(calculateTax(2_000_000)).toBe(320_000);
  });

  it("redondea el IVA al centavo", () => {
    expect(calculateTax(1)).toBe(0);
    expect(calculateTax(4)).toBe(1);
  });

  it("garantiza que total = subtotal + IVA, como exige la restricción de la base", () => {
    const totals = calculateTotals(1_333_333);
    expect(totals.totalCents).toBe(totals.subtotalCents + totals.taxCents);
  });

  it("acepta otra tasa de IVA", () => {
    expect(calculateTotals(10_000, 8).taxCents).toBe(800);
  });
});

describe("formatCurrency", () => {
  it("formatea en pesos mexicanos", () => {
    expect(formatCurrency(123_456)).toBe("$1,234.56");
  });
});
