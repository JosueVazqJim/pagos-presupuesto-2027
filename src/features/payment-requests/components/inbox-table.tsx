import Link from "next/link";
import type { SessionUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency } from "../domain/money";
import { availableActions } from "../domain/status-machine";
import type { InboxItem } from "../queries";
import { RequestActions } from "./request-actions";
import { InvoiceStatusBadge, StatusBadge } from "./status-badge";

type Props = { items: InboxItem[]; user: SessionUser; emptyMessage: string };

/** Tabla de trabajo para supervisor y Finanzas. Los botones se calculan con la máquina de estados. */
export function InboxTable({ items, user, emptyMessage }: Props) {
  if (items.length === 0) {
    return <p className="py-8 text-center text-muted-foreground">{emptyMessage}</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Folio</TableHead>
          <TableHead>Fecha</TableHead>
          <TableHead>Solicitante</TableHead>
          <TableHead>Proveedor / concepto</TableHead>
          <TableHead className="text-right">Total</TableHead>
          <TableHead>Estatus</TableHead>
          <TableHead>Factura</TableHead>
          <TableHead>
            <span className="sr-only">Acciones</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => (
          <TableRow key={item.id}>
            <TableCell>
              <Link href={`/solicitudes/${item.folio}`} className="font-medium underline-offset-4 hover:underline">
                #{item.folio}
              </Link>
            </TableCell>
            <TableCell className="whitespace-nowrap">{formatDateTime(item.createdAt)}</TableCell>
            <TableCell>
              <p>{item.requesterName}</p>
              <p className="text-sm text-muted-foreground">{item.departmentName}</p>
            </TableCell>
            <TableCell className="max-w-72">
              <p className="truncate">{item.supplierName}</p>
              <p className="truncate text-sm text-muted-foreground">{item.concept}</p>
            </TableCell>
            <TableCell className="text-right tabular-nums">{formatCurrency(item.totalCents)}</TableCell>
            <TableCell>
              <StatusBadge status={item.status} />
            </TableCell>
            <TableCell>
              <InvoiceStatusBadge status={item.invoiceStatus} />
            </TableCell>
            <TableCell>
              <RequestActions
                requestId={item.id}
                folio={item.folio}
                actions={availableActions(item.status, {
                  actorId: user.id,
                  actorRole: user.role,
                  requesterId: item.requesterId,
                  requesterSupervisorId: item.requesterSupervisorId,
                })}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
