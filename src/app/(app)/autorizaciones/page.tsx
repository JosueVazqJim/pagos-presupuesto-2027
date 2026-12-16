import { requireRole } from "@/lib/auth";

export const metadata = { title: "Autorizaciones" };

export default async function AuthorizationsPage() {
  await requireRole("SUPERVISOR");

  return (
    <section>
      <h1 className="text-2xl font-semibold">Autorizaciones</h1>
      <p className="text-muted-foreground">Solicitudes de tu equipo que exceden el presupuesto (Hito 4).</p>
    </section>
  );
}
