import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { formatDateOnly, formatDateTime } from "@/lib/format";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RequestHistory } from "@/features/payment-requests/components/request-history";
import { InvoiceStatusBadge, StatusBadge } from "@/features/payment-requests/components/status-badge";
import { canViewRequest } from "@/features/payment-requests/domain/access";
import { formatCurrency } from "@/features/payment-requests/domain/money";
import { getRequestByFolio, revealSupplierCardNumber } from "@/features/payment-requests/queries";
import { formatCardNumber, maskCard } from "@/features/payment-requests/domain/card";
import { RequestActions } from "@/features/payment-requests/components/request-actions";
import { availableActions } from "@/features/payment-requests/domain/status-machine";

type Props = { params: Promise<{ folio: string }> };

export async function generateMetadata({ params }: Props) {
  return { title: `Solicitud #${(await params).folio}` };
}

export default async function RequestDetailPage({ params }: Props) {
  const user = await requireUser();
  const folio = Number((await params).folio);
  if (!Number.isInteger(folio) || folio <= 0) notFound();

  const request = await getRequestByFolio(folio);

  // Si no tiene permiso, responde igual que si no existiera: no revela qué folios existen.
  if (
    !request ||
    !canViewRequest({
      viewerId: user.id,
      viewerRole: user.role,
      requesterId: request.requester.id,
      requesterSupervisorId: request.requester.supervisorId,
    })
  ) {
    notFound();
  }

  const actions = availableActions(request.status, {
    actorId: user.id,
    actorRole: user.role,
    requesterId: request.requester.id,
    requesterSupervisorId: request.requester.supervisorId,
  });

  // Finanzas paga, así que ve la tarjeta completa; los demás solo los últimos 4 dígitos.
  const { cardLast4 } = request.supplier;
  let cardLabel = "—";
  if (cardLast4) {
    const fullCard = user.role === "FINANZAS" ? await revealSupplierCardNumber(request.supplier.id) : null;
    cardLabel = fullCard ? formatCardNumber(fullCard) : maskCard(cardLast4);
  }

  const details = [
    { label: "Solicitante", value: `${request.requester.fullName} · ${request.department.name}` },
    { label: "Registrada", value: formatDateTime(request.createdAt) },
    { label: "Ejercicio fiscal", value: String(request.fiscalYear) },
    { label: "Proveedor", value: request.supplier.name },
    { label: "RFC", value: request.supplier.rfc ?? "—" },
    { label: "Banco", value: request.supplier.bank ?? "Sin datos bancarios" },
    { label: "Titular", value: request.supplier.accountHolder ?? "—" },
    { label: "CLABE", value: request.supplier.clabe ?? "—" },
    { label: "Tarjeta", value: cardLabel },
    { label: "Número de factura", value: request.invoiceNumber ?? "—" },
    { label: "Fecha de factura", value: request.invoiceDate ? formatDateOnly(request.invoiceDate) : "—" },
  ];

  return (
    <section className="mx-auto grid max-w-4xl gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid gap-2">
          <h1 className="text-2xl font-semibold">Solicitud #{request.folio}</h1>
          <p className="text-muted-foreground">{request.concept}</p>
          <div className="flex gap-2">
            <StatusBadge status={request.status} />
            <InvoiceStatusBadge status={request.invoiceStatus} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RequestActions requestId={request.id} folio={request.folio} actions={actions} size="default" />
          <Link href="/solicitudes" className={buttonVariants({ variant: "outline" })}>
            Volver
          </Link>
        </div>
      </div>

      {request.paymentProofPath && (
        <p className="flex flex-wrap items-center gap-3 rounded-md border bg-background p-3 text-sm">
          <span>Pagada el {request.paidAt ? formatDateTime(request.paidAt) : "—"}.</span>
          <a
            href={`/solicitudes/${request.folio}/comprobante`}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Ver comprobante
          </a>
        </p>
      )}

      {request.rejectionReason && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
          <strong>Motivo del rechazo:</strong> {request.rejectionReason}
        </p>
      )}

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Detalle</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 sm:grid-cols-2">
              {details.map((item) => (
                <div key={item.label}>
                  <dt className="text-sm text-muted-foreground">{item.label}</dt>
                  <dd className="break-words">{item.value}</dd>
                </div>
              ))}
            </dl>
            {request.notes && (
              <div className="mt-4">
                <p className="text-sm text-muted-foreground">Observaciones</p>
                <p className="whitespace-pre-line">{request.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Montos</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-2 tabular-nums">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd>{formatCurrency(request.subtotalCents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">IVA</dt>
                <dd>{formatCurrency(request.taxCents)}</dd>
              </div>
              <div className="flex justify-between border-t pt-2 text-lg font-semibold">
                <dt>Total</dt>
                <dd>{formatCurrency(request.totalCents)}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Historial</CardTitle>
        </CardHeader>
        <CardContent>
          <RequestHistory events={request.events} />
        </CardContent>
      </Card>
    </section>
  );
}
