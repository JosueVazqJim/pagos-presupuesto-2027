import { Skeleton } from "@/components/ui/skeleton";

/**
 * Estado de carga genérico de una página de la app.
 *
 * Cada carpeta de página bajo (app) tiene su propio loading.tsx que reexporta este componente.
 * Un único loading.tsx en (app) no basta: vive en el layout compartido y, al navegar entre
 * páginas hermanas (p. ej. /solicitudes → /finanzas), ese layout ya está montado y su
 * estado de carga no se activa. Next.js lo marca como navegación bloqueante en desarrollo.
 */
export function PageLoading() {
  return (
    <section className="space-y-3">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-96 max-w-full" />
    </section>
  );
}
