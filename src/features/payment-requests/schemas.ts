import { z } from "zod";
import { toCents } from "./domain/money";

const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;
const MAX_SUBTOTAL_CENTS = 100_000_000_00; // 100 millones de pesos

/** Los formularios envían "" en los campos vacíos; los tratamos como ausentes. */
const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

export const VAT_RATE_OPTIONS = ["16", "0"] as const;
export const INVOICE_STATUS_OPTIONS = ["REGISTRADA", "PENDIENTE", "NO_APLICA"] as const;

export const createRequestSchema = z
  .object({
    supplierId: z.uuid("Selecciona un proveedor."),
    concept: z
      .string()
      .trim()
      .min(5, "Describe el concepto (mínimo 5 caracteres).")
      .max(300, "El concepto es demasiado largo."),
    subtotal: z
      .string()
      .trim()
      .superRefine((value, context) => {
        // Una sola validación en orden: Zod 4 ejecuta todos los refine aunque falle el anterior.
        if (!AMOUNT_PATTERN.test(value)) {
          context.addIssue({ code: "custom", message: "Captura un monto válido, por ejemplo 1500.50." });
          return;
        }
        const cents = toCents(value);
        if (cents <= 0) context.addIssue({ code: "custom", message: "El monto debe ser mayor a cero." });
        if (cents > MAX_SUBTOTAL_CENTS) {
          context.addIssue({ code: "custom", message: "El monto excede el máximo permitido." });
        }
      }),
    vatRate: z.enum(VAT_RATE_OPTIONS, "Selecciona la tasa de IVA."),
    invoiceStatus: z.enum(INVOICE_STATUS_OPTIONS, "Selecciona el estatus de la factura."),
    invoiceNumber: z.preprocess(emptyToUndefined, z.string().trim().max(60).optional()),
    invoiceDate: z.preprocess(emptyToUndefined, z.iso.date("Fecha inválida.").optional()),
    notes: z.preprocess(emptyToUndefined, z.string().trim().max(1000).optional()),
  })
  .superRefine((data, context) => {
    if (data.invoiceStatus !== "REGISTRADA") return;

    if (!data.invoiceNumber) {
      context.addIssue({ code: "custom", path: ["invoiceNumber"], message: "Captura el número de factura." });
    }
    if (!data.invoiceDate) {
      context.addIssue({ code: "custom", path: ["invoiceDate"], message: "Captura la fecha de la factura." });
    } else if (data.invoiceDate > new Date().toISOString().slice(0, 10)) {
      context.addIssue({ code: "custom", path: ["invoiceDate"], message: "La fecha de factura no puede ser futura." });
    }
  });

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
