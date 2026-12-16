"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import type { Result } from "@/lib/result";
import { createRequestSchema } from "./schemas";
import { authorizeRequest, createPaymentRequest, payRequest, rejectRequest } from "./service";

/*
 * Capa de aplicación: autentica, valida la entrada y delega el caso de uso.
 * No contiene reglas de negocio. Cada acción es un punto de entrada público
 * (cualquiera puede enviar el POST), así que nada se da por válido.
 */

export type CreateRequestFormState =
  | { status: "idle" }
  | { status: "error"; error: string; fieldErrors?: Partial<Record<string, string[]>> }
  | { status: "success"; folio: number; message: string };

/** Refresca todas las vistas que muestran solicitudes, presupuesto o notificaciones. */
function refreshViews() {
  revalidatePath("/", "layout");
}

/** Errores inesperados: se registran con contexto y el usuario recibe un mensaje genérico. */
async function runSafely<T>(context: string, details: object, operation: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await operation();
  } catch (error) {
    console.error(`[${context}]`, { ...details, error });
    return { ok: false, error: "Ocurrió un error inesperado. Intenta de nuevo." };
  }
}

export async function createPaymentRequestAction(
  _previous: CreateRequestFormState,
  formData: FormData,
): Promise<CreateRequestFormState> {
  const user = await requireUser();

  const parsed = createRequestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      error: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const result = await runSafely("createPaymentRequest", { userId: user.id }, () =>
    createPaymentRequest(user, parsed.data),
  );
  if (!result.ok) return { status: "error", error: result.error };

  refreshViews();
  const message =
    result.data.status === "POR_AUTORIZAR"
      ? `Solicitud #${result.data.folio} registrada. Se envió a tu supervisor para su autorización.`
      : `Solicitud #${result.data.folio} registrada y enviada a Finanzas.`;
  return { status: "success", folio: result.data.folio, message };
}

export type TransitionActionResult = { ok: true; message: string } | { ok: false; error: string };

const requestIdSchema = z.uuid("Solicitud inválida.");
const optionalCommentSchema = z.string().trim().max(500, "El comentario es demasiado largo.").optional();
const reasonSchema = z
  .string()
  .trim()
  .min(5, "Indica el motivo del rechazo (mínimo 5 caracteres).")
  .max(500, "El motivo es demasiado largo.");

export async function authorizeRequestAction(requestId: string, comment?: string): Promise<TransitionActionResult> {
  const user = await requireUser();
  const input = z.object({ requestId: requestIdSchema, comment: optionalCommentSchema }).safeParse({ requestId, comment });
  if (!input.success) return { ok: false, error: input.error.issues[0].message };

  const result = await runSafely("authorizeRequest", { userId: user.id, requestId }, () =>
    authorizeRequest(user, input.data.requestId, input.data.comment || null),
  );
  if (!result.ok) return result;

  refreshViews();
  return { ok: true, message: `Solicitud #${result.data.folio} autorizada y enviada a Finanzas.` };
}

export async function rejectRequestAction(requestId: string, reason: string): Promise<TransitionActionResult> {
  const user = await requireUser();
  const input = z.object({ requestId: requestIdSchema, reason: reasonSchema }).safeParse({ requestId, reason });
  if (!input.success) return { ok: false, error: input.error.issues[0].message };

  const result = await runSafely("rejectRequest", { userId: user.id, requestId }, () =>
    rejectRequest(user, input.data.requestId, input.data.reason),
  );
  if (!result.ok) return result;

  refreshViews();
  return { ok: true, message: `Solicitud #${result.data.folio} rechazada.` };
}

export async function payRequestAction(formData: FormData): Promise<TransitionActionResult> {
  const user = await requireUser();
  const requestId = requestIdSchema.safeParse(formData.get("requestId"));
  const proof = formData.get("proof");
  if (!requestId.success) return { ok: false, error: requestId.error.issues[0].message };
  if (!(proof instanceof File)) return { ok: false, error: "Adjunta el comprobante de pago." };

  const result = await runSafely("payRequest", { userId: user.id, requestId: requestId.data }, () =>
    payRequest(user, requestId.data, proof),
  );
  if (!result.ok) return result;

  refreshViews();
  return { ok: true, message: `Solicitud #${result.data.folio} marcada como pagada.` };
}
