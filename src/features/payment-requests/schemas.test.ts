import { describe, expect, it } from "vitest";
import { createRequestSchema } from "./schemas";

const valid = {
  supplierId: "01a27c70-8b06-705e-96b2-ded93e440000",
  concept: "Compra de tóner para impresoras",
  subtotal: "1500.50",
  vatRate: "16",
  invoiceStatus: "PENDIENTE",
  invoiceNumber: "",
  invoiceDate: "",
  notes: "",
};

const errorsOf = (input: Record<string, unknown>) => {
  const result = createRequestSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
};

describe("createRequestSchema", () => {
  it("acepta una solicitud válida y convierte los campos vacíos en ausentes", () => {
    const result = createRequestSchema.safeParse(valid);
    expect(result.success).toBe(true);
    expect(result.data?.invoiceNumber).toBeUndefined();
    expect(result.data?.notes).toBeUndefined();
  });

  it.each(["0", "0.00", "abc", "12.345", "-10"])("rechaza el monto %j", (subtotal) => {
    expect(errorsOf({ ...valid, subtotal })).toContain("subtotal");
  });

  it("exige número y fecha cuando la factura está registrada", () => {
    expect(errorsOf({ ...valid, invoiceStatus: "REGISTRADA" })).toEqual(["invoiceNumber", "invoiceDate"]);
  });

  it("rechaza una fecha de factura futura", () => {
    expect(
      errorsOf({ ...valid, invoiceStatus: "REGISTRADA", invoiceNumber: "A-1", invoiceDate: "2999-01-01" }),
    ).toEqual(["invoiceDate"]);
  });

  it("rechaza un estatus de factura desconocido", () => {
    expect(errorsOf({ ...valid, invoiceStatus: "PERDIDA" })).toContain("invoiceStatus");
  });
});
