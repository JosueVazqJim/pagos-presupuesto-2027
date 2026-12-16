"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createPaymentRequestAction, type CreateRequestFormState } from "../actions";
import { exceedsAvailableBudget } from "../domain/budget";
import { calculateTotals, formatCurrency, toCents } from "../domain/money";
import { INVOICE_STATUS_LABELS } from "../labels";
import type { SupplierOption } from "../queries";
import { INVOICE_STATUS_OPTIONS, VAT_RATE_OPTIONS } from "../schemas";

type Props = {
  suppliers: SupplierOption[];
  availableCents: number;
  hasSupervisor: boolean;
};

const initialState: CreateRequestFormState = { status: "idle" };

const selectClassName =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

/** Calcula el total en vivo con las mismas reglas que usa el servidor (dominio compartido). */
function previewTotals(subtotal: string, vatRate: string) {
  try {
    return calculateTotals(toCents(subtotal), Number(vatRate));
  } catch {
    return null;
  }
}

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <p className="text-sm text-destructive">{messages[0]}</p>;
}

export function RequestForm({ suppliers, availableCents, hasSupervisor }: Props) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(createPaymentRequestAction, initialState);
  const [subtotal, setSubtotal] = useState("");
  const [vatRate, setVatRate] = useState<string>("16");
  const [invoiceStatus, setInvoiceStatus] = useState<string>("PENDIENTE");

  const totals = previewTotals(subtotal, vatRate);
  const exceeds = totals ? exceedsAvailableBudget(totals.totalCents, availableCents) : false;
  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};

  useEffect(() => {
    if (state.status === "success") {
      toast.success(state.message);
      router.push(`/solicitudes/${state.folio}`);
    }
  }, [state, router]);

  return (
    <form action={formAction} className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor="supplierId">Proveedor</Label>
        <select id="supplierId" name="supplierId" required defaultValue="" className={selectClassName}>
          <option value="" disabled>
            Selecciona un proveedor
          </option>
          {suppliers.map((supplier) => (
            <option key={supplier.id} value={supplier.id}>
              {supplier.name}
              {supplier.bank ? ` · ${supplier.bank}` : " · sin datos bancarios"}
            </option>
          ))}
        </select>
        <FieldError messages={errors.supplierId} />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="concept">Concepto</Label>
        <Input id="concept" name="concept" required minLength={5} maxLength={300} placeholder="Ej. Compra de tóner para impresoras" />
        <FieldError messages={errors.concept} />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="grid gap-2">
          <Label htmlFor="subtotal">Subtotal (MXN)</Label>
          <Input
            id="subtotal"
            name="subtotal"
            inputMode="decimal"
            required
            placeholder="0.00"
            value={subtotal}
            onChange={(event) => setSubtotal(event.target.value)}
          />
          <FieldError messages={errors.subtotal} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="vatRate">IVA</Label>
          <select
            id="vatRate"
            name="vatRate"
            value={vatRate}
            onChange={(event) => setVatRate(event.target.value)}
            className={selectClassName}
          >
            {VAT_RATE_OPTIONS.map((rate) => (
              <option key={rate} value={rate}>
                {rate === "0" ? "Sin IVA" : `${rate} %`}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <span className="text-sm font-medium">Total</span>
          <p className="flex h-9 items-center text-lg font-semibold">
            {totals ? formatCurrency(totals.totalCents) : "—"}
          </p>
        </div>
      </div>

      {exceeds && (
        <p role="status" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {hasSupervisor
            ? "Este monto excede el presupuesto disponible de tu departamento. La solicitud requerirá la autorización de tu supervisor antes de llegar a Finanzas."
            : "Este monto excede el presupuesto disponible y no tienes un supervisor asignado para autorizarlo. Contacta a Finanzas."}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="grid gap-2">
          <Label htmlFor="invoiceStatus">Factura</Label>
          <select
            id="invoiceStatus"
            name="invoiceStatus"
            value={invoiceStatus}
            onChange={(event) => setInvoiceStatus(event.target.value)}
            className={selectClassName}
          >
            {INVOICE_STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {INVOICE_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>
        {invoiceStatus === "REGISTRADA" && (
          <>
            <div className="grid gap-2">
              <Label htmlFor="invoiceNumber">Número de factura</Label>
              <Input id="invoiceNumber" name="invoiceNumber" maxLength={60} required />
              <FieldError messages={errors.invoiceNumber} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="invoiceDate">Fecha de factura</Label>
              <Input id="invoiceDate" name="invoiceDate" type="date" required />
              <FieldError messages={errors.invoiceDate} />
            </div>
          </>
        )}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="notes">Observaciones (opcional)</Label>
        <Textarea id="notes" name="notes" maxLength={1000} rows={3} placeholder="Información adicional para Finanzas" />
      </div>

      {state.status === "error" && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending || state.status === "success" || (exceeds && !hasSupervisor)}>
          {isPending ? "Registrando…" : "Registrar solicitud"}
        </Button>
      </div>
    </form>
  );
}
