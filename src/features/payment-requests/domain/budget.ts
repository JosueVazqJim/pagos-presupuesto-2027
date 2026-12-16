import type { RequestStatus } from "./types";

/** Estatus cuyo monto ya está apartado del presupuesto aunque todavía no se pague. */
const COMMITTED_STATUSES: readonly RequestStatus[] = ["POR_AUTORIZAR", "PENDIENTE"];
const EXERCISED_STATUSES: readonly RequestStatus[] = ["PAGADA"];

export type AmountsByStatus = Partial<Record<RequestStatus, number>>;

export type BudgetSummary = {
  assignedCents: number;
  committedCents: number;
  exercisedCents: number;
  availableCents: number;
  /** Porcentaje del asignado ya comprometido o ejercido (0 a 100+). */
  usedPercent: number;
};

function sumStatuses(amounts: AmountsByStatus, statuses: readonly RequestStatus[]): number {
  return statuses.reduce((total, status) => total + (amounts[status] ?? 0), 0);
}

/**
 * Disponible = Asignado − Ejercido − Comprometido.
 * Las solicitudes rechazadas no consumen presupuesto.
 */
export function summarizeBudget(assignedCents: number, amounts: AmountsByStatus): BudgetSummary {
  const committedCents = sumStatuses(amounts, COMMITTED_STATUSES);
  const exercisedCents = sumStatuses(amounts, EXERCISED_STATUSES);
  const usedCents = committedCents + exercisedCents;

  return {
    assignedCents,
    committedCents,
    exercisedCents,
    availableCents: assignedCents - usedCents,
    usedPercent: assignedCents > 0 ? Math.round((usedCents / assignedCents) * 100) : 0,
  };
}

/** Una solicitud requiere autorización si su total supera lo disponible. */
export function exceedsAvailableBudget(totalCents: number, availableCents: number): boolean {
  return totalCents > availableCents;
}
