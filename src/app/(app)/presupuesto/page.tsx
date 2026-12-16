import { requireRole } from "@/lib/auth";

export const metadata = { title: "Presupuesto 2027" };

export default async function BudgetPage() {
  await requireRole("SUPERVISOR", "FINANZAS");

  return (
    <section>
      <h1 className="text-2xl font-semibold">Presupuesto 2027</h1>
      <p className="text-muted-foreground">Asignado, comprometido, ejercido y disponible por departamento (Hito 5).</p>
    </section>
  );
}
