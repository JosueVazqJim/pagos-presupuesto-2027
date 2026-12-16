import type { InvoiceStatus, RequestStatus } from "@/generated/prisma/client";

export const STATUS_LABELS: Record<RequestStatus, string> = {
  POR_AUTORIZAR: "Por autorizar",
  PENDIENTE: "Pendiente de pago",
  PAGADA: "Pagada",
  RECHAZADA: "Rechazada",
};

export const STATUS_BADGE_VARIANT: Record<RequestStatus, "default" | "secondary" | "destructive" | "outline"> = {
  POR_AUTORIZAR: "outline",
  PENDIENTE: "secondary",
  PAGADA: "default",
  RECHAZADA: "destructive",
};

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  REGISTRADA: "Factura registrada",
  PENDIENTE: "Factura Pendiente",
  NO_APLICA: "Factura No aplica",
};
