import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { InvoiceStatusBadge, StatusBadge } from "@/features/payment-requests/components/status-badge";
import { formatCurrency } from "@/features/payment-requests/domain/money";
import { listMyRequests, MY_REQUESTS_PAGE_SIZE } from "@/features/payment-requests/queries";

export const metadata = { title: "Mis solicitudes" };

type Props = { searchParams: Promise<{ page?: string }> };

export default async function MyRequestsPage({ searchParams }: Props) {
  const user = await requireUser();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const { items, total } = await listMyRequests(user.id, page);
  const totalPages = Math.max(1, Math.ceil(total / MY_REQUESTS_PAGE_SIZE));

  return (
    <section className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Mis solicitudes</h1>
          <p className="text-muted-foreground">Consulta el estatus de tus solicitudes de pago.</p>
        </div>
        <Link href="/solicitudes/nueva" className={buttonVariants()}>
          Nueva solicitud
        </Link>
      </div>

      <Card>
        <CardContent>
          {items.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">Aún no has registrado solicitudes.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Folio</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Proveedor</TableHead>
                  <TableHead>Concepto</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Estatus</TableHead>
                  <TableHead>Factura</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.folio}>
                    <TableCell>
                      <Link href={`/solicitudes/${item.folio}`} className="font-medium underline-offset-4 hover:underline">
                        #{item.folio}
                      </Link>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{formatDateTime(item.createdAt)}</TableCell>
                    <TableCell>{item.supplierName}</TableCell>
                    <TableCell className="max-w-64 truncate">{item.concept}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCurrency(item.totalCents)}</TableCell>
                    <TableCell>
                      <StatusBadge status={item.status} />
                    </TableCell>
                    <TableCell>
                      <InvoiceStatusBadge status={item.invoiceStatus} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <nav className="flex items-center justify-end gap-2 text-sm">
          {page > 1 && (
            <Link href={`?page=${page - 1}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
              Anterior
            </Link>
          )}
          <span className="text-muted-foreground">
            Página {page} de {totalPages}
          </span>
          {page < totalPages && (
            <Link href={`?page=${page + 1}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
              Siguiente
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
