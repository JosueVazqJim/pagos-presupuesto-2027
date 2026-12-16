import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { NotificationsLink } from "@/components/layout/notifications-link";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * El layout no lee la sesión directamente: con Cache Components, leer cookies fuera de
 * <Suspense> impide prerenderizar la ruta y rompe el build. Todo lo que depende del usuario
 * (menú por rol, pie del sidebar, campana) va en su propio <Suspense>; cada página usa
 * loading.tsx como estado de carga. 
 * el proxy exige sesión y cada página llama a requireUser/requireRole.
 *
 * El sidebar siempre inicia abierto: el ejemplo de shadcn lee una cookie aquí para recordar
 * su estado entre visitas, pero eso volvería dinámico todo el layout.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="bg-muted/40">
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4">
          <SidebarTrigger className="-ml-1" aria-label="Mostrar u ocultar el menú" />
          <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
          <span className="text-sm text-muted-foreground">Plataforma de solicitudes de pago</span>
          <div className="ml-auto">
            <Suspense fallback={<Skeleton className="size-9 rounded-md" />}>
              <CurrentUserNotifications />
            </Suspense>
          </div>
        </header>
        {/* Las páginas muestran loading.tsx mientras cargan (también al navegar entre ellas). */}
        <main className="mx-auto w-full max-w-6xl px-4 py-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}

async function CurrentUserNotifications() {
  const user = await requireUser();
  return <NotificationsLink userId={user.id} />;
}
