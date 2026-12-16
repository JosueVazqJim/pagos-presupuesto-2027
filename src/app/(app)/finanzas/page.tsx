import { requireRole } from "@/lib/auth";

export const metadata = { title: "Bandeja de Finanzas" };

export default async function FinanceInboxPage() {
  await requireRole("FINANZAS");

  return (
    <section>
      <h1 className="text-2xl font-semibold">Bandeja de Finanzas</h1>
      <p className="text-muted-foreground">Solicitudes pendientes de pago (Hito 4).</p>
    </section>
  );
}
