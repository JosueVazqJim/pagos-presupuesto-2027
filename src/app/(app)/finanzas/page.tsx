import Link from "next/link";
import type { RequestStatus } from "@/generated/prisma/client";
import { requireRole } from "@/lib/auth";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { InboxTable } from "@/features/payment-requests/components/inbox-table";
import { STATUS_LABELS } from "@/features/payment-requests/labels";
import {
  countRequestsByStatus,
  FINANCE_INBOX_PAGE_SIZE,
  listFinanceInbox,
} from "@/features/payment-requests/queries";

export const metadata = { title: "Bandeja de Finanzas" };

const TABS: { value: RequestStatus | "TODAS"; label: string }[] = [
  { value: "PENDIENTE", label: STATUS_LABELS.PENDIENTE },
  { value: "POR_AUTORIZAR", label: STATUS_LABELS.POR_AUTORIZAR },
  { value: "PAGADA", label: "Pagadas" },
  { value: "RECHAZADA", label: "Rechazadas" },
  { value: "TODAS", label: "Todas" },
];

type Props = { searchParams: Promise<{ estatus?: string; page?: string }> };

export default async function FinanceInboxPage({ searchParams }: Props) {
  const user = await requireRole("FINANZAS");
  const params = await searchParams;

  // Lista blanca: cualquier valor desconocido en la URL vuelve a "Pendiente de pago".
  const status = TABS.find((tab) => tab.value === params.estatus)?.value ?? "PENDIENTE";
  const page = Math.max(1, Number(params.page) || 1);

  const [{ items, total }, counts] = await Promise.all([listFinanceInbox(status, page), countRequestsByStatus()]);
  const totalPages = Math.max(1, Math.ceil(total / FINANCE_INBOX_PAGE_SIZE));
  const countFor = (value: RequestStatus | "TODAS") =>
    value === "TODAS" ? Object.values(counts).reduce((sum, count) => sum + (count ?? 0), 0) : (counts[value] ?? 0);

  return (
    <section className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Bandeja de Finanzas</h1>
        <p className="text-muted-foreground">Registra pagos con su comprobante o rechaza solicitudes indicando el motivo.</p>
      </div>

      <nav className="flex flex-wrap gap-2" aria-label="Filtrar por estatus">
        {TABS.map((tab) => (
          <Link
            key={tab.value}
            href={`?estatus=${tab.value}`}
            aria-current={tab.value === status ? "page" : undefined}
            className={buttonVariants({ variant: tab.value === status ? "default" : "outline", size: "sm" })}
          >
            {tab.label} ({countFor(tab.value)})
          </Link>
        ))}
      </nav>

      <Card>
        <CardContent>
          <InboxTable items={items} user={user} emptyMessage="No hay solicitudes con este estatus." />
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <nav className="flex items-center justify-end gap-2 text-sm">
          {page > 1 && (
            <Link
              href={`?estatus=${status}&page=${page - 1}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Anterior
            </Link>
          )}
          <span className="text-muted-foreground">
            Página {page} de {totalPages}
          </span>
          {page < totalPages && (
            <Link
              href={`?estatus=${status}&page=${page + 1}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Siguiente
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
