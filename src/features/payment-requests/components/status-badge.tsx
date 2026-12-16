import type { InvoiceStatus, RequestStatus } from "@/generated/prisma/client";
import { Badge } from "@/components/ui/badge";
import { INVOICE_STATUS_LABELS, STATUS_BADGE_VARIANT, STATUS_LABELS } from "../labels";

export function StatusBadge({ status }: { status: RequestStatus }) {
  return <Badge variant={STATUS_BADGE_VARIANT[status]}>{STATUS_LABELS[status]}</Badge>;
}

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  return <Badge variant={status === "PENDIENTE" ? "outline" : "secondary"}>{INVOICE_STATUS_LABELS[status]}</Badge>;
}
