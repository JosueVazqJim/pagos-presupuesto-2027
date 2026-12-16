import { describe, expect, it } from "vitest";
import { combineBudgetSummaries, exceedsAvailableBudget, summarizeBudget } from "./budget";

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

describe("combineBudgetSummaries", () => {
  it("suma los presupuestos y recalcula el porcentaje usado sobre el total", () => {
    const ti = summarizeBudget(100_000, { PAGADA: 50_000 });
    const comercial = summarizeBudget(300_000, { PENDIENTE: 50_000 });

    expect(combineBudgetSummaries([ti, comercial])).toEqual({
      assignedCents: 400_000,
      committedCents: 50_000,
      exercisedCents: 50_000,
      availableCents: 300_000,
      usedPercent: 25,
    });
  });

  it("devuelve ceros si no hay presupuestos", () => {
    expect(combineBudgetSummaries([])).toEqual({
      assignedCents: 0,
      committedCents: 0,
      exercisedCents: 0,
      availableCents: 0,
      usedPercent: 0,
    });
  });
});
