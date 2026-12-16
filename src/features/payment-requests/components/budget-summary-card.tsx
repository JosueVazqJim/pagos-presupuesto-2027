import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { BudgetSummary } from "../domain/budget";
import { formatCurrency } from "../domain/money";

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
      </CardContent>
    </Card>
  );
}
