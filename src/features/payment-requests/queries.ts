import "server-only";
import type { InvoiceStatus, Prisma, RequestStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { decryptCardNumber } from "@/lib/card-crypto";
import { toCents } from "./domain/money";
import { combineBudgetSummaries, summarizeBudget, type AmountsByStatus, type BudgetSummary } from "./domain/budget";

type DbClient = Prisma.TransactionClient;

/** Convierte un Decimal de Prisma a centavos. Fuera de esta capa solo circulan enteros. */
export function decimalToCents(value: { toFixed(digits: number): string } | null | undefined): number {
  return value ? toCents(value.toFixed(2)) : 0;
}

/** Suma de montos por estatus de un departamento en un ejercicio. La agregación ocurre en SQL. */
export async function sumAmountsByStatus(
  db: DbClient,
  departmentId: string,
  fiscalYear: number,
): Promise<AmountsByStatus> {
  const groups = await db.paymentRequest.groupBy({
    by: ["status"],
    where: { departmentId, fiscalYear },
    _sum: { total: true },
  });

  return Object.fromEntries(
    groups.map((group) => [group.status, decimalToCents(group._sum.total)]),
  ) as AmountsByStatus;
}

export async function getBudgetSummary(departmentId: string, fiscalYear: number): Promise<BudgetSummary | null> {
  const budget = await prisma.budget.findUnique({
    where: { departmentId_fiscalYear: { departmentId, fiscalYear } },
    select: { assignedAmount: true },
  });
  if (!budget) return null;

  const amounts = await sumAmountsByStatus(prisma, departmentId, fiscalYear);
  return summarizeBudget(decimalToCents(budget.assignedAmount), amounts);
}

export type SupplierOption = { id: string; name: string; bank: string | null };

export async function listActiveSuppliers(): Promise<SupplierOption[]> {
  return prisma.supplier.findMany({
    where: { isActive: true },
    select: { id: true, name: true, bank: true },
    orderBy: { name: "asc" },
  });
}

export const MY_REQUESTS_PAGE_SIZE = 20;

export type RequestListItem = {
  folio: number;
  createdAt: Date;
  supplierName: string;
  concept: string;
  totalCents: number;
  status: RequestStatus;
  invoiceStatus: InvoiceStatus;
};

export async function listMyRequests(
  requesterId: string,
  page = 1,
): Promise<{ items: RequestListItem[]; total: number }> {
  const where = { requesterId };
  const [rows, total] = await Promise.all([
    prisma.paymentRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * MY_REQUESTS_PAGE_SIZE,
      take: MY_REQUESTS_PAGE_SIZE,
      select: {
        folio: true,
        createdAt: true,
        concept: true,
        total: true,
        status: true,
        invoiceStatus: true,
        supplier: { select: { name: true } },
      },
    }),
    prisma.paymentRequest.count({ where }),
  ]);

  return {
    total,
    items: rows.map((row) => ({
      folio: row.folio,
      createdAt: row.createdAt,
      supplierName: row.supplier.name,
      concept: row.concept,
      totalCents: decimalToCents(row.total),
      status: row.status,
      invoiceStatus: row.invoiceStatus,
    })),
  };
}

export async function getRequestByFolio(folio: number) {
  const request = await prisma.paymentRequest.findUnique({
    where: { folio },
    select: {
      id: true,
      folio: true,
      status: true,
      invoiceStatus: true,
      fiscalYear: true,
      concept: true,
      invoiceNumber: true,
      invoiceDate: true,
      subtotal: true,
      tax: true,
      total: true,
      notes: true,
      rejectionReason: true,
      paymentProofPath: true,
      paidAt: true,
      createdAt: true,
      department: { select: { name: true } },
      requester: { select: { id: true, fullName: true, supervisorId: true } },
      // Solo los últimos 4 de la tarjeta; el número completo se pide aparte (revealSupplierCardNumber).
      supplier: { select: { id: true, name: true, rfc: true, bank: true, accountHolder: true, clabe: true, cardLast4: true } },
      events: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          fromStatus: true,
          toStatus: true,
          comment: true,
          createdAt: true,
          actor: { select: { fullName: true } },
        },
      },
    },
  });
  if (!request) return null;

  return {
    ...request,
    subtotalCents: decimalToCents(request.subtotal),
    taxCents: decimalToCents(request.tax),
    totalCents: decimalToCents(request.total),
  };
}

export type RequestDetail = NonNullable<Awaited<ReturnType<typeof getRequestByFolio>>>;

/**
 * Número de tarjeta completo de un proveedor, descifrado. Solo para Finanzas, que es quien paga:
 * quien llama debe haber verificado el rol. Devuelve null si el proveedor no tiene tarjeta.
 */
export async function revealSupplierCardNumber(supplierId: string): Promise<string | null> {
  const supplier = await prisma.supplier.findUnique({
    where: { id: supplierId },
    select: { cardNumberEncrypted: true },
  });
  return supplier?.cardNumberEncrypted ? decryptCardNumber(supplier.cardNumberEncrypted) : null;
}

// ---------------------------------------------------------------------------
// Bandejas de trabajo
// ---------------------------------------------------------------------------

export type InboxItem = RequestListItem & {
  id: string;
  requesterId: string;
  requesterName: string;
  requesterSupervisorId: string | null;
  departmentName: string;
};

const inboxSelect = {
  id: true,
  folio: true,
  createdAt: true,
  concept: true,
  total: true,
  status: true,
  invoiceStatus: true,
  requesterId: true,
  supplier: { select: { name: true } },
  department: { select: { name: true } },
  requester: { select: { fullName: true, supervisorId: true } },
} satisfies Prisma.PaymentRequestSelect;

type InboxRow = Prisma.PaymentRequestGetPayload<{ select: typeof inboxSelect }>;

function toInboxItem(row: InboxRow): InboxItem {
  return {
    id: row.id,
    folio: row.folio,
    createdAt: row.createdAt,
    supplierName: row.supplier.name,
    concept: row.concept,
    totalCents: decimalToCents(row.total),
    status: row.status,
    invoiceStatus: row.invoiceStatus,
    requesterId: row.requesterId,
    requesterName: row.requester.fullName,
    requesterSupervisorId: row.requester.supervisorId,
    departmentName: row.department.name,
  };
}

/** Solicitudes del equipo de un supervisor que esperan su autorización (las más antiguas primero). */
export async function listPendingAuthorizations(supervisorId: string): Promise<InboxItem[]> {
  const rows = await prisma.paymentRequest.findMany({
    where: { status: "POR_AUTORIZAR", requester: { supervisorId } },
    orderBy: { createdAt: "asc" },
    select: inboxSelect,
  });
  return rows.map(toInboxItem);
}

export const FINANCE_INBOX_PAGE_SIZE = 20;

/** Bandeja de Finanzas filtrada por estatus. Las pendientes se muestran de la más antigua a la más reciente. */
export async function listFinanceInbox(
  status: RequestStatus | "TODAS",
  page = 1,
): Promise<{ items: InboxItem[]; total: number }> {
  const where = status === "TODAS" ? {} : { status };
  const [rows, total] = await Promise.all([
    prisma.paymentRequest.findMany({
      where,
      orderBy: { createdAt: status === "PENDIENTE" ? "asc" : "desc" },
      skip: (page - 1) * FINANCE_INBOX_PAGE_SIZE,
      take: FINANCE_INBOX_PAGE_SIZE,
      select: inboxSelect,
    }),
    prisma.paymentRequest.count({ where }),
  ]);
  return { items: rows.map(toInboxItem), total };
}

/** Conteo por estatus para las pestañas de la bandeja. */
export async function countRequestsByStatus(): Promise<Partial<Record<RequestStatus, number>>> {
  const groups = await prisma.paymentRequest.groupBy({ by: ["status"], _count: { _all: true } });
  return Object.fromEntries(groups.map((group) => [group.status, group._count._all]));
}

// ---------------------------------------------------------------------------
// Dashboard de presupuesto
// ---------------------------------------------------------------------------

export type DepartmentBudget = { departmentId: string; name: string; summary: BudgetSummary };

/**
 * Presupuesto por departamento en un ejercicio fiscal.
 * Dos consultas en total, sin importar cuántos departamentos o solicitudes existan:
 * los montos se agregan en SQL (groupBy) y se combinan en memoria con las reglas del dominio.
 */
export async function getBudgetDashboard(
  fiscalYear: number,
): Promise<{ departments: DepartmentBudget[]; totals: BudgetSummary }> {
  const [budgets, groups] = await Promise.all([
    prisma.budget.findMany({
      where: { fiscalYear },
      select: { departmentId: true, assignedAmount: true, department: { select: { name: true } } },
      orderBy: { department: { name: "asc" } },
    }),
    prisma.paymentRequest.groupBy({
      by: ["departmentId", "status"],
      where: { fiscalYear },
      _sum: { total: true },
    }),
  ]);

  const amountsByDepartment = new Map<string, AmountsByStatus>();
  for (const group of groups) {
    const amounts = amountsByDepartment.get(group.departmentId) ?? {};
    amounts[group.status] = decimalToCents(group._sum.total);
    amountsByDepartment.set(group.departmentId, amounts);
  }

  const departments = budgets.map((budget) => ({
    departmentId: budget.departmentId,
    name: budget.department.name,
    summary: summarizeBudget(decimalToCents(budget.assignedAmount), amountsByDepartment.get(budget.departmentId) ?? {}),
  }));

  return { departments, totals: combineBudgetSummaries(departments.map((department) => department.summary)) };
}