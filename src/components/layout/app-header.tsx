import Link from "next/link";
import type { Role } from "@/generated/prisma/client";
import type { SessionUser } from "@/lib/auth";
import { signOut } from "@/features/auth/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { NotificationsLink } from "@/components/layout/notifications-link";

type NavItem = { href: string; label: string; roles: Role[] };

const NAV_ITEMS: NavItem[] = [
  { href: "/solicitudes", label: "Mis solicitudes", roles: ["SOLICITANTE", "SUPERVISOR", "FINANZAS"] },
  { href: "/autorizaciones", label: "Autorizaciones", roles: ["SUPERVISOR"] },
  { href: "/finanzas", label: "Bandeja de Finanzas", roles: ["FINANZAS"] },
  { href: "/presupuesto", label: "Presupuesto 2027", roles: ["SUPERVISOR", "FINANZAS"] },
];

const ROLE_LABELS: Record<Role, string> = {
  SOLICITANTE: "Colaborador",
  SUPERVISOR: "Supervisor",
  FINANZAS: "Finanzas",
};

export function AppHeader({ user }: { user: SessionUser }) {
  const items = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3">
        <nav className="flex flex-wrap items-center gap-1">
          <span className="mr-4 font-semibold">Solicitudes de pago</span>
          {items.map((item) => (
            <Link key={item.href} href={item.href} className={buttonVariants({ variant: "ghost", size: "sm" })}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3 text-sm">
        <NotificationsLink userId={user.id} />
          <div className="text-right leading-tight">
            <p className="font-medium">{user.fullName}</p>
            <p className="text-muted-foreground">
              {ROLE_LABELS[user.role]} · {user.department.name}
            </p>
          </div>
          <form action={signOut}>
            <Button type="submit" variant="outline" size="sm">
              Salir
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
