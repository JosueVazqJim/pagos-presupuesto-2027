import { Suspense } from "react";
import { LogOut, Receipt } from "lucide-react";
import type { Role } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { signOut } from "@/features/auth/actions";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarRail,
} from "@/components/ui/sidebar";
import { NavMain } from "./nav-main";

const ROLE_LABELS: Record<Role, string> = {
  SOLICITANTE: "Colaborador",
  SUPERVISOR: "Supervisor",
  FINANZAS: "Finanzas",
};
import { Skeleton } from "@/components/ui/skeleton"


/**
 * El marco del sidebar es estático y se puede prerenderizar.
 * Lo que depende del usuario (menú por rol y pie con su nombre) va dentro de <Suspense>,
 * igual que el resto del layout, para cumplir con Cache Components.
 */
export function AppSidebar() {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <div className="flex items-center gap-2 px-2 py-1.5">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Receipt className="size-4" aria-hidden />
              </div>
              <div className="grid leading-tight group-data-[collapsible=icon]:hidden">
                <span className="truncate font-semibold">Solicitudes de pago</span>
                <span className="truncate text-xs text-muted-foreground">Presupuesto 2027</span>
              </div>
            </div>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <Suspense fallback={<NavSkeleton />}>
          <CurrentUserNav />
        </Suspense>
      </SidebarContent>

      <SidebarFooter>
      <Suspense fallback={<FooterSkeleton />}>
        <CurrentUserFooter />
      </Suspense>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}

async function CurrentUserNav() {
  const user = await requireUser();
  return <NavMain role={user.role} />;
}

async function CurrentUserFooter() {
  const user = await requireUser();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <div className="grid px-2 py-1.5 text-sm leading-tight group-data-[collapsible=icon]:hidden">
          <span className="truncate font-medium">{user.fullName}</span>
          <span className="truncate text-xs text-muted-foreground">
            {ROLE_LABELS[user.role]} · {user.department.name}
          </span>
        </div>
      </SidebarMenuItem>
      <SidebarMenuItem>
        <form action={signOut}>
          <SidebarMenuButton type="submit" tooltip="Cerrar sesión">
            <LogOut />
            <span>Cerrar sesión</span>
          </SidebarMenuButton>
        </form>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

/** Anchos fijos: con Cache Components el fallback se prerenderiza y no puede usar Math.random(). */
const SKELETON_WIDTHS = ["w-32", "w-28", "w-36", "w-24"];

function NavSkeleton() {
  return (
    <div className="grid gap-3 p-4" aria-hidden>
      {SKELETON_WIDTHS.map((width) => (
        <div key={width} className="flex items-center gap-2">
          <Skeleton className="size-4 rounded-sm" />
          <Skeleton className={`h-4 ${width} group-data-[collapsible=icon]:hidden`} />
        </div>
      ))}
    </div>
  );
}

function FooterSkeleton() {
  return (
    <div className="grid gap-2 p-2" aria-hidden>
      <Skeleton className="h-4 w-32 group-data-[collapsible=icon]:hidden" />
      <Skeleton className="h-8 w-full" />
    </div>
  );
}
