import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { AppHeader } from "@/components/layout/app-header";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * El layout no lee la sesión directamente: con Cache Components, leer cookies fuera de
 * <Suspense> impide prerenderizar la ruta y rompe el build. El encabezado (que sí depende
 * del usuario) y cada página se transmiten dentro de su propio <Suspense>.
 * La protección no cambia: el proxy exige sesión y cada página llama a requireUser/requireRole.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-svh bg-muted/40">
      <Suspense fallback={<HeaderSkeleton />}>
        <CurrentUserHeader />
      </Suspense>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
      </main>
    </div>
  );
}

async function CurrentUserHeader() {
  const user = await requireUser();
  return <AppHeader user={user} />;
}

function HeaderSkeleton() {
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-8 w-40" />
      </div>
    </header>
  );
}

function PageSkeleton() {
  return (
    <section className="space-y-3">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-96 max-w-full" />
    </section>
  );
}
