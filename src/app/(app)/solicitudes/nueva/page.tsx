import { requireUser } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BudgetSummaryCard } from "@/features/payment-requests/components/budget-summary-card";
import { RequestForm } from "@/features/payment-requests/components/request-form";
import { CURRENT_FISCAL_YEAR } from "@/features/payment-requests/domain/fiscal-year";
import { getBudgetSummary, listActiveSuppliers } from "@/features/payment-requests/queries";

export const metadata = { title: "Nueva solicitud" };

export default async function NewRequestPage() {
  const user = await requireUser();
  const [summary, suppliers] = await Promise.all([
    getBudgetSummary(user.department.id, CURRENT_FISCAL_YEAR),
    listActiveSuppliers(),
  ]);

  return (
    <section className="mx-auto grid max-w-3xl gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Nueva solicitud de pago</h1>
        <p className="text-muted-foreground">
          Se registrará en el presupuesto {CURRENT_FISCAL_YEAR} de {user.department.name}.
        </p>
      </div>

      {summary ? (
        <>
          <BudgetSummaryCard departmentName={user.department.name} fiscalYear={CURRENT_FISCAL_YEAR} summary={summary} />
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Datos de la solicitud</CardTitle>
            </CardHeader>
            <CardContent>
              <RequestForm
                suppliers={suppliers}
                availableCents={summary.availableCents}
                hasSupervisor={user.supervisorId !== null}
              />
            </CardContent>
          </Card>
        </>
      ) : (
        <p className="rounded-md border p-4 text-muted-foreground">
          Tu departamento no tiene presupuesto asignado para {CURRENT_FISCAL_YEAR}. Contacta a Finanzas.
        </p>
      )}
    </section>
  );
}
