import type { BudgetSummary } from "../domain/budget";
import { formatCurrency } from "../domain/money";

/** Porcentaje acotado a 0–100 para el ancho de la barra. */
const percentOf = (part: number, whole: number) => (whole > 0 ? Math.min(100, Math.max(0, (part / whole) * 100)) : 0);

/**
 * Barra apilada: ejercido + comprometido sobre el asignado.
 * Una sola forma muestra a la vez cuánto se gastó, cuánto está apartado y cuánto queda.
 */
export function BudgetBar({ summary }: { summary: BudgetSummary }) {
  const exercised = percentOf(summary.exercisedCents, summary.assignedCents);
  const committed = Math.min(100 - exercised, percentOf(summary.committedCents, summary.assignedCents));
  const isOverBudget = summary.availableCents < 0;

  const description =
    `Ejercido ${formatCurrency(summary.exercisedCents)}, comprometido ${formatCurrency(summary.committedCents)}, ` +
    `disponible ${formatCurrency(summary.availableCents)} de ${formatCurrency(summary.assignedCents)} asignados.`;

  return (
    <div
      role="img"
      aria-label={description}
      title={description}
      className={`flex h-3 w-full overflow-hidden rounded-full bg-muted ${isOverBudget ? "ring-2 ring-destructive" : ""}`}
    >
      <div className="h-full bg-primary" style={{ width: `${exercised}%` }} />
      <div className="h-full bg-primary/40" style={{ width: `${committed}%` }} />
    </div>
  );
}

export function BudgetLegend() {
  return (
    <ul className="flex flex-wrap gap-4 text-sm text-muted-foreground">
      <li className="flex items-center gap-2">
        <span className="size-3 rounded-sm bg-primary" aria-hidden /> Ejercido (pagado)
      </li>
      <li className="flex items-center gap-2">
        <span className="size-3 rounded-sm bg-primary/40" aria-hidden /> Comprometido (por autorizar o por pagar)
      </li>
      <li className="flex items-center gap-2">
        <span className="size-3 rounded-sm bg-muted ring-1 ring-border" aria-hidden /> Disponible
      </li>
    </ul>
  );
}
