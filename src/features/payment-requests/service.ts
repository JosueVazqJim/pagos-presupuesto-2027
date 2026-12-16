import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma, RequestStatus } from "@/generated/prisma/client";
import type { SessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, type Result } from "@/lib/result";
import { createSupabaseAdminClient, PAYMENT_PROOFS_BUCKET } from "@/lib/supabase/admin";
import { summarizeBudget } from "./domain/budget";
import { CURRENT_FISCAL_YEAR } from "./domain/fiscal-year";
import { calculateTotals, formatCurrency, fromCents, toCents } from "./domain/money";
import { PROOF_ERROR_MESSAGES, validateProofFile } from "./domain/proof-file";
import { decideInitialStatus, resolveTransition } from "./domain/status-machine";
import type { RequestAction } from "./domain/types";
import { decimalToCents, sumAmountsByStatus } from "./queries";
import type { CreateRequestInput } from "./schemas";

export type CreatedRequest = { folio: number; status: RequestStatus };

/**
 * Caso de uso: registrar una solicitud de pago.
 *
 * Todo ocurre en una transacción. La fila del presupuesto se bloquea (SELECT ... FOR UPDATE)
 * para que dos solicitudes simultáneas del mismo departamento no consuman el mismo disponible.
 */
export async function createPaymentRequest(
  user: SessionUser,
  input: CreateRequestInput,
): Promise<Result<CreatedRequest>> {
  const totals = calculateTotals(toCents(input.subtotal), Number(input.vatRate));
  const hasInvoice = input.invoiceStatus === "REGISTRADA";

  const supplier = await prisma.supplier.findFirst({
    where: { id: input.supplierId, isActive: true },
    select: { id: true },
  });
  if (!supplier) return fail("El proveedor seleccionado no existe o está inactivo.");

  return prisma.$transaction(async (tx) => {
    const lockedBudget = await tx.$queryRaw<{ assigned: string }[]>`
      SELECT assigned_amount::text AS assigned
      FROM budgets
      WHERE department_id = ${user.department.id}::uuid AND fiscal_year = ${CURRENT_FISCAL_YEAR}
      FOR UPDATE`;
    if (lockedBudget.length === 0) {
      return fail<CreatedRequest>(`Tu departamento no tiene presupuesto asignado para ${CURRENT_FISCAL_YEAR}.`);
    }

    const amounts = await sumAmountsByStatus(tx, user.department.id, CURRENT_FISCAL_YEAR);
    const budget = summarizeBudget(toCents(lockedBudget[0].assigned), amounts);

    const decision = decideInitialStatus({
      totalCents: totals.totalCents,
      availableCents: budget.availableCents,
      hasSupervisor: user.supervisorId !== null,
    });
    if (!decision.ok) {
      return fail<CreatedRequest>(
        "La solicitud excede el presupuesto disponible y no tienes un supervisor asignado para autorizarla. Contacta a Finanzas.",
      );
    }

    const request = await tx.paymentRequest.create({
      data: {
        status: decision.status,
        invoiceStatus: input.invoiceStatus,
        fiscalYear: CURRENT_FISCAL_YEAR,
        requesterId: user.id,
        departmentId: user.department.id,
        supplierId: supplier.id,
        concept: input.concept,
        invoiceNumber: hasInvoice ? input.invoiceNumber : null,
        invoiceDate: hasInvoice && input.invoiceDate ? new Date(input.invoiceDate) : null,
        subtotal: fromCents(totals.subtotalCents),
        tax: fromCents(totals.taxCents),
        total: fromCents(totals.totalCents),
        notes: input.notes ?? null,
        events: {
          create: { actorId: user.id, fromStatus: null, toStatus: decision.status, comment: "Solicitud registrada" },
        },
      },
      select: { id: true, folio: true },
    });

    const amount = formatCurrency(totals.totalCents);
    const notifications =
      decision.status === "POR_AUTORIZAR"
        ? [
            {
              recipientId: user.supervisorId!,
              message: `${user.fullName} solicita autorización para la solicitud #${request.folio} por ${amount}: excede el presupuesto disponible.`,
            },
          ]
        : (
            await tx.profile.findMany({
              where: { role: "FINANZAS", id: { not: user.id } },
              select: { id: true },
            })
          ).map((finance) => ({
            recipientId: finance.id,
            message: `Nueva solicitud #${request.folio} de ${user.fullName} por ${amount}.`,
          }));

    if (notifications.length > 0) {
      await tx.notification.createMany({
        data: notifications.map((notification) => ({ ...notification, requestId: request.id })),
      });
    }

    return ok({ folio: request.folio, status: decision.status });
  });
}

// ---------------------------------------------------------------------------
// Cambios de estatus: autorizar, rechazar y pagar
// ---------------------------------------------------------------------------

const TRANSITION_ERRORS: Record<"INVALID_TRANSITION" | "FORBIDDEN" | "SELF_ACTION", string> = {
  INVALID_TRANSITION: "La solicitud ya no está en un estatus que permita esta acción. Recarga la página.",
  FORBIDDEN: "No tienes permiso para realizar esta acción sobre la solicitud.",
  SELF_ACTION: "No puedes autorizar, pagar ni rechazar tu propia solicitud.",
};

type PreparedTransition = {
  request: {
    id: string;
    folio: number;
    fiscalYear: number;
    status: RequestStatus;
    requesterId: string;
    totalCents: number;
  };
  to: RequestStatus;
};

type NotificationDraft = { recipientId: string; message: string };

/**
 * Paso 1: carga la solicitud y pregunta a la máquina de estados si la acción es válida.
 * No modifica nada; permite validar antes de efectos externos, como subir un archivo.
 */
async function prepareTransition(
  user: SessionUser,
  requestId: string,
  action: RequestAction,
): Promise<Result<PreparedTransition>> {
  const request = await prisma.paymentRequest.findUnique({
    where: { id: requestId },
    select: {
      id: true,
      folio: true,
      fiscalYear: true,
      status: true,
      requesterId: true,
      total: true,
      requester: { select: { supervisorId: true } },
    },
  });
  if (!request) return fail("La solicitud no existe.");

  const decision = resolveTransition(action, request.status, {
    actorId: user.id,
    actorRole: user.role,
    requesterId: request.requesterId,
    requesterSupervisorId: request.requester.supervisorId,
  });
  if (!decision.ok) return fail(TRANSITION_ERRORS[decision.reason]);

  return ok({
    to: decision.to,
    request: {
      id: request.id,
      folio: request.folio,
      fiscalYear: request.fiscalYear,
      status: request.status,
      requesterId: request.requesterId,
      totalCents: decimalToCents(request.total),
    },
  });
}

/**
 * Paso 2: aplica el cambio en una transacción (estatus + bitácora + notificaciones).
 * Bloqueo optimista: solo actualiza si la solicitud sigue en el estatus que se validó.
 * Si otra persona actuó primero, no se pisa su cambio.
 */
async function commitTransition(
  user: SessionUser,
  prepared: PreparedTransition,
  options: {
    comment: string | null;
    data?: Prisma.PaymentRequestUpdateManyMutationInput;
    notifications: (tx: Prisma.TransactionClient) => Promise<NotificationDraft[]>;
  },
): Promise<Result<{ folio: number }>> {
  const { request, to } = prepared;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.paymentRequest.updateMany({
      where: { id: request.id, status: request.status },
      data: { ...options.data, status: to },
    });
    if (updated.count === 0) {
      return fail<{ folio: number }>("Otra persona actualizó esta solicitud mientras la revisabas. Recarga la página.");
    }

    await tx.requestEvent.create({
      data: { requestId: request.id, actorId: user.id, fromStatus: request.status, toStatus: to, comment: options.comment },
    });

    const drafts = await options.notifications(tx);
    if (drafts.length > 0) {
      await tx.notification.createMany({
        data: drafts.map((draft) => ({ ...draft, requestId: request.id })),
      });
    }

    return ok({ folio: request.folio });
  });
}

async function financeRecipients(tx: Prisma.TransactionClient, excludeIds: string[]): Promise<string[]> {
  const profiles = await tx.profile.findMany({
    where: { role: "FINANZAS", id: { notIn: excludeIds } },
    select: { id: true },
  });
  return profiles.map((profile) => profile.id);
}

export async function authorizeRequest(
  user: SessionUser,
  requestId: string,
  comment: string | null,
): Promise<Result<{ folio: number }>> {
  const prepared = await prepareTransition(user, requestId, "AUTORIZAR");
  if (!prepared.ok) return prepared;
  const { request } = prepared.data;
  const amount = formatCurrency(request.totalCents);

  return commitTransition(user, prepared.data, {
    comment: comment ?? "Autorizada por el supervisor directo",
    notifications: async (tx) => [
      {
        recipientId: request.requesterId,
        message: `Tu solicitud #${request.folio} fue autorizada por ${user.fullName} y pasó a Finanzas.`,
      },
      ...(await financeRecipients(tx, [request.requesterId])).map((recipientId) => ({
        recipientId,
        message: `Nueva solicitud #${request.folio} por ${amount}, autorizada por ${user.fullName}.`,
      })),
    ],
  });
}

export async function rejectRequest(
  user: SessionUser,
  requestId: string,
  reason: string,
): Promise<Result<{ folio: number }>> {
  const prepared = await prepareTransition(user, requestId, "RECHAZAR");
  if (!prepared.ok) return prepared;
  const { request } = prepared.data;

  return commitTransition(user, prepared.data, {
    comment: reason,
    data: { rejectionReason: reason },
    notifications: async () => [
      {
        recipientId: request.requesterId,
        message: `Tu solicitud #${request.folio} fue rechazada por ${user.fullName}: ${reason}`,
      },
    ],
  });
}

/**
 * Caso de uso: registrar el pago con su comprobante.
 * 1. Valida permisos y estatus (sin efectos).
 * 2. Valida el archivo por tipo, tamaño y contenido real.
 * 3. Sube el comprobante a Storage.
 * 4. Confirma el cambio en la base de datos. Si falla, elimina el archivo subido (compensación),
 *    porque Storage y Postgres no comparten una misma transacción.
 */
export async function payRequest(user: SessionUser, requestId: string, proof: File): Promise<Result<{ folio: number }>> {
  const prepared = await prepareTransition(user, requestId, "PAGAR");
  if (!prepared.ok) return prepared;
  const { request } = prepared.data;

  const header = new Uint8Array(await proof.slice(0, 8).arrayBuffer());
  const validation = validateProofFile({ size: proof.size, type: proof.type, header });
  if (!validation.ok) return fail(PROOF_ERROR_MESSAGES[validation.reason]);

  const storage = createSupabaseAdminClient().storage.from(PAYMENT_PROOFS_BUCKET);
  const path = `${request.fiscalYear}/${request.folio}/${randomUUID()}.${validation.extension}`;

  const upload = await storage.upload(path, proof, { contentType: validation.contentType, upsert: false });
  if (upload.error) {
    console.error("[payRequest] Error al subir el comprobante", { folio: request.folio, error: upload.error });
    return fail("No se pudo subir el comprobante. Intenta de nuevo.");
  }

  try {
    const result = await commitTransition(user, prepared.data, {
      comment: "Pago realizado con comprobante",
      data: { paymentProofPath: path, paidAt: new Date() },
      notifications: async () => [
        {
          recipientId: request.requesterId,
          message: `Tu solicitud #${request.folio} fue pagada. Ya puedes consultar el comprobante.`,
        },
      ],
    });
    if (!result.ok) await storage.remove([path]);
    return result;
  } catch (error) {
    await storage.remove([path]);
    throw error;
  }
}
