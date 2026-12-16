import { requireUser } from "@/lib/auth";

export const metadata = { title: "Mis solicitudes" };

export default async function MyRequestsPage() {
  const user = await requireUser();

  return (
    <section>
      <h1 className="text-2xl font-semibold">Mis solicitudes</h1>
      <p className="text-muted-foreground">Hola, {user.fullName}. Aquí verás tus solicitudes de pago (Hito 3).</p>
    </section>
  );
}
