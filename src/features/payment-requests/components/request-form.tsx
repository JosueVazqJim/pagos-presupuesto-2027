"use client";

import { useActionState, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";

type Props = {
  suppliers: SupplierOption[];
  availableCents: number;
  hasSupervisor: boolean;
};

type SupplierItem = { value: string; label: string };

const initialState: CreateRequestFormState = { status: "idle" };

const VAT_ITEMS = VAT_RATE_OPTIONS.map((rate) => ({
  value: rate,
  label: rate === "0" ? "Sin IVA" : `${rate} %`,
}));

const INVOICE_ITEMS = INVOICE_STATUS_OPTIONS.map((status) => ({
  value: status,
  label: INVOICE_STATUS_LABELS[status],
}));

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

/**
 * Con Cache Components, Next.js no desmonta la página al navegar: la oculta con <Activity> y
 * conserva su estado. Sin este reinicio, al volver a "Nueva solicitud" el formulario seguiría
 * en estado "success" y su efecto redirigiría otra vez al detalle de la solicitud anterior.
 *
 * Tras un registro exitoso, al ocultarse la página se cambia la `key` y el formulario se monta
 * de nuevo, vacío. Si el usuario sale sin enviar, el borrador se conserva.
 */
export function RequestForm(props: Props) {
  const [formKey, setFormKey] = useState(0);
  const shouldReset = useRef(false);

  useLayoutEffect(() => {
    // La limpieza corre cuando Activity oculta la página.
    return () => {
      if (shouldReset.current) {
        shouldReset.current = false;
        setFormKey((key) => key + 1);
      }
    };
  }, []);

  return (
    <RequestFormFields
      key={formKey}
      {...props}
      onCreated={() => {
        shouldReset.current = true;
      }}
    />
  );
}

function RequestFormFields({
  suppliers,
  availableCents,
  hasSupervisor,
  onCreated,
}: Props & { onCreated: () => void }) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(createPaymentRequestAction, initialState);
  const [subtotal, setSubtotal] = useState("");
  const [vatRate, setVatRate] = useState<string>("16");
  const [invoiceStatus, setInvoiceStatus] = useState<string>("PENDIENTE");

  const totals = previewTotals(subtotal, vatRate);
  const exceeds = totals ? exceedsAvailableBudget(totals.totalCents, availableCents) : false;
  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};

  const supplierItems = useMemo<SupplierItem[]>(
    () =>
      suppliers.map((supplier) => ({
        value: supplier.id,
        label: supplier.bank ? `${supplier.name} · ${supplier.bank}` : `${supplier.name} · sin datos bancarios`,
      })),
    [suppliers],
  );
  const [supplier, setSupplier] = useState<SupplierItem | null>(null);

  useEffect(() => {
    if (state.status === "success") {
      onCreated();
      toast.success(state.message);
      router.push(`/solicitudes/${state.folio}`);
    }
    // onCreated cambia en cada render del padre; solo importa reaccionar a un nuevo `state`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, router]);

  return (
    <form action={formAction} className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor="supplier">Proveedor</Label>
        <Combobox
          items={supplierItems}
          value={supplier}
          onValueChange={(item) => setSupplier(item)}
          itemToStringValue={(item) => item.label}
        >
          <ComboboxInput id="supplier" placeholder="Busca por nombre o banco" />
          <ComboboxContent>
            <ComboboxEmpty>No se encontró el proveedor.</ComboboxEmpty>
            <ComboboxList>
              {(item: SupplierItem) => (
                <ComboboxItem key={item.value} value={item}>
                  {item.label}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
        {/* El servidor recibe el id del proveedor, no el texto visible. */}
        <input type="hidden" name="supplierId" value={supplier?.value ?? ""} />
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
          <Select
            name="vatRate"
            items={VAT_ITEMS}
            value={vatRate}
            onValueChange={(value) => value && setVatRate(value)}
          >
            <SelectTrigger id="vatRate" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {VAT_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
          <Select
            name="invoiceStatus"
            items={INVOICE_ITEMS}
            value={invoiceStatus}
            onValueChange={(value) => value && setInvoiceStatus(value)}
          >
            <SelectTrigger id="invoiceStatus" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INVOICE_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
        <Button type="submit" disabled={isPending || state.status === "success" || !supplier || (exceeds && !hasSupervisor)}>
          {isPending ? "Registrando…" : "Registrar solicitud"}
        </Button>
      </div>
    </form>
  );
}
