import "server-only";
import type { RequestStatus } from "@/generated/prisma/client";
import type { SessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, type Result } from "@/lib/result";
import { summarizeBudget } from "./domain/budget";
import { CURRENT_FISCAL_YEAR } from "./domain/fiscal-year";
import { calculateTotals, formatCurrency, fromCents, toCents } from "./domain/money";
import { decideInitialStatus } from "./domain/status-machine";
import { sumAmountsByStatus } from "./queries";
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
