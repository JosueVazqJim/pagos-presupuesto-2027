import { requireRole } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BudgetBar, BudgetLegend } from "@/features/payment-requests/components/budget-bar";
import { CURRENT_FISCAL_YEAR } from "@/features/payment-requests/domain/fiscal-year";
import { formatCurrency } from "@/features/payment-requests/domain/money";
import { getBudgetDashboard } from "@/features/payment-requests/queries";

export const metadata = { title: `Presupuesto ${CURRENT_FISCAL_YEAR}` };

export default async function BudgetPage() {
  await requireRole("SUPERVISOR", "FINANZAS");
  const { departments, totals } = await getBudgetDashboard(CURRENT_FISCAL_YEAR);

  const kpis = [
    { label: "Asignado", value: totals.assignedCents, hint: `${departments.length} departamentos` },
    { label: "Ejercido", value: totals.exercisedCents, hint: "Solicitudes pagadas" },
    { label: "Comprometido", value: totals.committedCents, hint: "Por autorizar o por pagar" },
    {
      label: "Disponible",
      value: totals.availableCents,
      hint: `${Math.max(0, 100 - totals.usedPercent)} % del asignado`,
    },
  ];

  return (
    <section className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Presupuesto {CURRENT_FISCAL_YEAR}</h1>
        <p className="text-muted-foreground">
          Disponible = asignado − ejercido − comprometido. Lo comprometido se descuenta para no aprobar gastos que ya no caben.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label}>
            <CardHeader>
              <CardTitle className="text-sm font-normal text-muted-foreground">{kpi.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className={`text-2xl font-semibold tabular-nums ${kpi.value < 0 ? "text-destructive" : ""}`}>
                {formatCurrency(kpi.value)}
              </p>
              <p className="text-sm text-muted-foreground">{kpi.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="gap-3">
          <CardTitle className="text-base">Por departamento</CardTitle>
          <BudgetLegend />
        </CardHeader>
        <CardContent>
          {departments.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">
              No hay presupuestos asignados para {CURRENT_FISCAL_YEAR}.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Departamento</TableHead>
                  <TableHead className="w-1/3">Uso del presupuesto</TableHead>
                  <TableHead className="text-right">Asignado</TableHead>
                  <TableHead className="text-right">Ejercido</TableHead>
                  <TableHead className="text-right">Comprometido</TableHead>
                  <TableHead className="text-right">Disponible</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {departments.map(({ departmentId, name, summary }) => (
                  <TableRow key={departmentId}>
                    <TableCell className="font-medium">{name}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <BudgetBar summary={summary} />
                        <span className="w-12 shrink-0 text-right text-sm tabular-nums text-muted-foreground">
                          {summary.usedPercent} %
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatCurrency(summary.assignedCents)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCurrency(summary.exercisedCents)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCurrency(summary.committedCents)}</TableCell>
                    <TableCell
                      className={`text-right font-medium tabular-nums ${summary.availableCents < 0 ? "text-destructive" : ""}`}
                    >
                      {formatCurrency(summary.availableCents)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
