import { describe, expect, it } from "vitest";
import { exceedsAvailableBudget, summarizeBudget } from "./budget";

describe("summarizeBudget", () => {
  it("calcula comprometido, ejercido y disponible", () => {
    const summary = summarizeBudget(100_000, {
      POR_AUTORIZAR: 10_000,
      PENDIENTE: 20_000,
      PAGADA: 30_000,
      RECHAZADA: 99_999,
    });

    expect(summary).toEqual({
      assignedCents: 100_000,
      committedCents: 30_000,
      exercisedCents: 30_000,
      availableCents: 40_000,
      usedPercent: 60,
    });
  });

  it("no descuenta las solicitudes rechazadas", () => {
    expect(summarizeBudget(50_000, { RECHAZADA: 50_000 }).availableCents).toBe(50_000);
  });

  it("muestra disponible negativo si el gasto supera lo asignado", () => {
    const summary = summarizeBudget(10_000, { PAGADA: 15_000 });
    expect(summary.availableCents).toBe(-5_000);
    expect(summary.usedPercent).toBe(150);
  });

  it("no divide entre cero cuando no hay presupuesto asignado", () => {
    expect(summarizeBudget(0, {}).usedPercent).toBe(0);
  });
});

describe("exceedsAvailableBudget", () => {
  it("permite gastar exactamente lo disponible", () => {
    expect(exceedsAvailableBudget(40_000, 40_000)).toBe(false);
  });

  it("detecta cuando se excede por un centavo", () => {
    expect(exceedsAvailableBudget(40_001, 40_000)).toBe(true);
  });
});
