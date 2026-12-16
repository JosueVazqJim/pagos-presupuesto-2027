import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { BudgetSummary } from "../domain/budget";
import { formatCurrency } from "../domain/money";
import { Progress } from "@/components/ui/progress";

type Props = { departmentName: string; fiscalYear: number; summary: BudgetSummary };

export function BudgetSummaryCard({ departmentName, fiscalYear, summary }: Props) {
  const items = [
    { label: "Asignado", value: summary.assignedCents },
    { label: "Comprometido", value: summary.committedCents },
    { label: "Ejercido", value: summary.exercisedCents },
    { label: "Disponible", value: summary.availableCents, highlight: true },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Presupuesto {fiscalYear} · {departmentName}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {items.map((item) => (
            <div key={item.label}>
              <dt className="text-sm text-muted-foreground">{item.label}</dt>
              <dd className={item.highlight ? "text-lg font-semibold" : "text-lg"}>{formatCurrency(item.value)}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 grid gap-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Presupuesto usado</span>
          <span className={`tabular-nums ${summary.availableCents < 0 ? "font-medium text-destructive" : ""}`}>
            {summary.usedPercent} %
          </span>
        </div>
        <Progress
          value={Math.min(100, summary.usedPercent)}
          aria-label={`Presupuesto usado: ${summary.usedPercent} %`}
        />
      </div>
      </CardContent>
    </Card>
  );
}
