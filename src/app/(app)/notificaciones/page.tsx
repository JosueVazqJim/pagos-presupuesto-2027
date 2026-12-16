import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { markAllNotificationsAsReadAction } from "@/features/notifications/actions";
import { listNotifications } from "@/features/notifications/queries";

export const metadata = { title: "Notificaciones" };

export default async function NotificationsPage() {
  const user = await requireUser();
  const notifications = await listNotifications(user.id);
  const hasUnread = notifications.some((notification) => notification.readAt === null);

  return (
    <section className="mx-auto grid max-w-3xl gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Notificaciones</h1>
        {hasUnread && (
          <form action={markAllNotificationsAsReadAction}>
            <Button type="submit" variant="outline" size="sm">
              Marcar todas como leídas
            </Button>
          </form>
        )}
      </div>

      <Card>
        <CardContent>
          {notifications.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">No tienes notificaciones.</p>
          ) : (
            <ul className="divide-y">
              {notifications.map((notification) => (
                <li key={notification.id} className="flex gap-3 py-3">
                  <span
                    className={`mt-2 size-2 shrink-0 rounded-full ${notification.readAt ? "bg-transparent" : "bg-primary"}`}
                    aria-label={notification.readAt ? undefined : "Sin leer"}
                  />
                  <div className="grid gap-1">
                    <p className={notification.readAt ? "text-muted-foreground" : "font-medium"}>{notification.message}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatDateTime(notification.createdAt)}
                      {notification.request && (
                        <>
                          {" · "}
                          <Link href={`/solicitudes/${notification.request.folio}`} className="underline underline-offset-4">
                            Ver solicitud #{notification.request.folio}
                          </Link>
                        </>
                      )}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
