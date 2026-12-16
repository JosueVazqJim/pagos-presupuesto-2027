import { requireRole } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import { InboxTable } from "@/features/payment-requests/components/inbox-table";
import { listPendingAuthorizations } from "@/features/payment-requests/queries";

export const metadata = { title: "Autorizaciones" };

export default async function AuthorizationsPage() {
  const user = await requireRole("SUPERVISOR");
  const items = await listPendingAuthorizations(user.id);

  return (
    <section className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Autorizaciones</h1>
        <p className="text-muted-foreground">
          Solicitudes de tu equipo que exceden el presupuesto disponible de su departamento.
        </p>
      </div>
      <Card>
        <CardContent>
          <InboxTable items={items} user={user} emptyMessage="No hay solicitudes pendientes de tu autorización." />
        </CardContent>
      </Card>
    </section>
  );
}
