import Link from "next/link";
import { Bell } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { countUnreadNotifications } from "@/features/notifications/queries";

/** Campana con el número de notificaciones sin leer. Va en el encabezado, junto al nombre del usuario. */
export async function NotificationsLink({ userId }: { userId: string }) {
  const unread = await countUnreadNotifications(userId);
  const label = unread > 0 ? `Notificaciones (${unread} sin leer)` : "Notificaciones";

  return (
    <Link
      href="/notificaciones"
      aria-label={label}
      title={label}
      className={`${buttonVariants({ variant: "ghost", size: "icon" })} relative`}
    >
      <Bell className="size-5" aria-hidden />
      {unread > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-xs font-medium text-white">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
