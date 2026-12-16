import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { createClient } from "@supabase/supabase-js";
import { InvoiceStatus, PrismaClient, RequestStatus, Role } from "../src/generated/prisma/client";
import { cardLast4, isValidCardNumber } from "../src/features/payment-requests/domain/card";
import { encryptCardNumber } from "../src/lib/card-crypto";

/**
 * Datos de prueba 100 % ficticios. Es idempotente: se puede ejecutar varias veces
 * sin duplicar información.
 */

const FISCAL_YEAR = 2027;
const VAT_RATE_PERCENT = 16;
const PROOFS_BUCKET = "payment-proofs";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta la variable de entorno ${name}`);
  return value;
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: requireEnv("DATABASE_URL") }),
});

const supabase = createClient(
  requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
  requireEnv("SUPABASE_SECRET_KEY"),
  { auth: { autoRefreshToken: false, persistSession: false } },
);

/** Calcula subtotal, IVA y total en centavos para evitar errores de punto flotante. */
function amounts(subtotalCents: number) {
  const taxCents = Math.round((subtotalCents * VAT_RATE_PERCENT) / 100);
  const toPesos = (cents: number) => (cents / 100).toFixed(2);
  return {
    subtotal: toPesos(subtotalCents),
    tax: toPesos(taxCents),
    total: toPesos(subtotalCents + taxCents),
  };
}

const departments = [
  { name: "Administración", budget: "850000.00" },
  { name: "Comercial", budget: "1200000.00" },
  { name: "Finanzas", budget: "400000.00" },
  { name: "Operaciones", budget: "950000.00" },
  { name: "TI", budget: "600000.00" },
];

/** Las tarjetas son números de prueba públicos (pasan Luhn, no pertenecen a nadie). */
const suppliers = [
  { name: "Papelería y Suministros del Centro", rfc: "PSC200101AB1", bank: "Banamex", accountHolder: "Papelería y Suministros del Centro SA de CV", clabe: "002180001234567896", card: null },
  { name: "Soluciones Tecnológicas Demo", rfc: "STD190505CD2", bank: "BBVA", accountHolder: "Soluciones Tecnológicas Demo SA de CV", clabe: "012180002345678906", card: null },
  { name: "Mantenimiento Integral Ficticio", rfc: null, bank: "Santander", accountHolder: "Juan Ejemplo Pérez", clabe: "014180003456789011", card: "4111111111111111" },
  { name: "Logística Ejemplo", rfc: "LEJ180303EF3", bank: "Banorte", accountHolder: "Logística Ejemplo SA de CV", clabe: "072180004567890128", card: "5555555555554444" },
];

/** Columnas de tarjeta: el número va cifrado y aparte los últimos 4 para mostrarlo enmascarado. */
function cardColumns(card: string | null) {
  if (!card) return { cardNumberEncrypted: null, cardLast4: null };
  if (!isValidCardNumber(card)) throw new Error(`Tarjeta de prueba inválida: termina en ${cardLast4(card)}`);
  return { cardNumberEncrypted: encryptCardNumber(card), cardLast4: cardLast4(card) };
}

const SUPERVISOR_EMAIL = "javier@example.com";

/** El supervisor va primero para poder asignarlo a los solicitantes. */
const users = [
  { email: SUPERVISOR_EMAIL, fullName: "Javier Vera", role: Role.SUPERVISOR, department: "Administración", supervisor: null },
  { email: "finanzas@example.com", fullName: "Laura Finanzas", role: Role.FINANZAS, department: "Finanzas", supervisor: null },
  { email: "cristian@example.com", fullName: "Cristian Canales", role: Role.SOLICITANTE, department: "TI", supervisor: SUPERVISOR_EMAIL },
  { email: "comercial@example.com", fullName: "Ana Comercial", role: Role.SOLICITANTE, department: "Comercial", supervisor: SUPERVISOR_EMAIL },
  { email: "operaciones@example.com", fullName: "Pedro Operaciones", role: Role.SOLICITANTE, department: "Operaciones", supervisor: SUPERVISOR_EMAIL },
  { email: "tesoreria@example.com", fullName: "Jorge Tesorería", role: Role.FINANZAS, department: "Finanzas", supervisor: null },
];

async function ensureAuthUser(email: string, password: string): Promise<string> {
  const { data: list, error: listError } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  if (listError) throw listError;

  const existing = list.users.find((user) => user.email === email);
  if (existing) return existing.id;

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  return data.user.id;
}

async function ensureProofsBucket(): Promise<void> {
  const { data: bucket } = await supabase.storage.getBucket(PROOFS_BUCKET);
  if (bucket) return;

  const { error } = await supabase.storage.createBucket(PROOFS_BUCKET, {
    public: false,
    fileSizeLimit: "5MB",
    allowedMimeTypes: ["application/pdf", "image/png", "image/jpeg"],
  });
  if (error) throw error;
}

async function uploadDemoProof(path: string): Promise<void> {
  const minimalPdf = Buffer.from(
    "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF",
  );
  const { error } = await supabase.storage
    .from(PROOFS_BUCKET)
    .upload(path, minimalPdf, { contentType: "application/pdf", upsert: true });
  if (error) throw error;
}

async function main() {
  const password = requireEnv("SEED_USER_PASSWORD");

  // 1. Departamentos y presupuesto 2027
  const departmentIds = new Map<string, string>();
  for (const { name, budget } of departments) {
    const department = await prisma.department.upsert({
      where: { name },
      update: {},
      create: { name },
    });
    departmentIds.set(name, department.id);

    await prisma.budget.upsert({
      where: { departmentId_fiscalYear: { departmentId: department.id, fiscalYear: FISCAL_YEAR } },
      update: { assignedAmount: budget },
      create: { departmentId: department.id, fiscalYear: FISCAL_YEAR, assignedAmount: budget },
    });
  }

  // 2. Proveedores con datos bancarios estructurados
  const supplierIds: string[] = [];
  for (const { card, ...supplier } of suppliers) {
    const cardData = cardColumns(card);
    const record = await prisma.supplier.upsert({
      where: { clabe: supplier.clabe },
      // Actualiza la tarjeta también en proveedores ya existentes (p. ej. tras agregar la columna).
      update: cardData,
      create: { ...supplier, ...cardData },
    });
    supplierIds.push(record.id);
  }

  // 3. Usuarios en Supabase Auth + perfil con rol, departamento y supervisor directo
  const profileIds = new Map<string, string>();
  for (const user of users) {
    const id = await ensureAuthUser(user.email, password);
    const profile = {
      fullName: user.fullName,
      role: user.role,
      departmentId: departmentIds.get(user.department)!,
      supervisorId: user.supervisor ? profileIds.get(user.supervisor)! : null,
    };
    await prisma.profile.upsert({
      where: { id },
      update: profile,
      create: { id, email: user.email, ...profile },
    });
    profileIds.set(user.email, id);
  }

  // 4. Bucket privado para comprobantes
  await ensureProofsBucket();

  // 5. Solicitudes de ejemplo (solo si aún no hay ninguna)
  if ((await prisma.paymentRequest.count()) > 0) {
    console.log("Ya existen solicitudes; se omiten las de ejemplo.");
    return;
  }

  const financeId = profileIds.get("finanzas@example.com")!;
  const samples = [
    { email: "cristian@example.com", supplier: 1, concept: "Licencias de software de oficina", cents: 1_850_000, status: RequestStatus.PAGADA, invoice: InvoiceStatus.REGISTRADA },
    { email: "cristian@example.com", supplier: 1, concept: "Compra de UPS para servidores", cents: 2_665_000, status: RequestStatus.PENDIENTE, invoice: InvoiceStatus.PENDIENTE },
    { email: "cristian@example.com", supplier: 1, concept: "Renovación de equipo de cómputo", cents: 60_000_000, status: RequestStatus.POR_AUTORIZAR, invoice: InvoiceStatus.PENDIENTE },
    { email: "comercial@example.com", supplier: 3, concept: "Envío de equipos de demostración", cents: 450_000, status: RequestStatus.PAGADA, invoice: InvoiceStatus.NO_APLICA },
    { email: "comercial@example.com", supplier: 0, concept: "Material impreso para congreso", cents: 1_200_000, status: RequestStatus.PENDIENTE, invoice: InvoiceStatus.REGISTRADA },
    { email: "operaciones@example.com", supplier: 2, concept: "Mantenimiento de instalaciones", cents: 980_000, status: RequestStatus.RECHAZADA, invoice: InvoiceStatus.REGISTRADA },
  ];

  // Falla con un mensaje claro si una solicitud de ejemplo apunta a un correo que no está en `users`.
  const unknownEmails = samples.map((sample) => sample.email).filter((email) => !profileIds.has(email));
  if (unknownEmails.length > 0) {
    throw new Error(`Solicitudes de ejemplo con usuarios que no existen en \`users\`: ${[...new Set(unknownEmails)].join(", ")}`);
  }

  for (const [index, sample] of samples.entries()) {
    const requesterId = profileIds.get(sample.email)!;
    const requester = users.find((user) => user.email === sample.email)!;
    const isPaid = sample.status === RequestStatus.PAGADA;
    const isRejected = sample.status === RequestStatus.RECHAZADA;
    const hasInvoice = sample.invoice === InvoiceStatus.REGISTRADA;
    const initialStatus = sample.status === RequestStatus.POR_AUTORIZAR ? RequestStatus.POR_AUTORIZAR : RequestStatus.PENDIENTE;
    const proofPath = isPaid ? `seed/comprobante-${index + 1}.pdf` : null;

    if (proofPath) await uploadDemoProof(proofPath);

    await prisma.paymentRequest.create({
      data: {
        status: sample.status,
        invoiceStatus: sample.invoice,
        fiscalYear: FISCAL_YEAR,
        requesterId,
        departmentId: departmentIds.get(requester.department)!,
        supplierId: supplierIds[sample.supplier],
        concept: sample.concept,
        invoiceNumber: hasInvoice ? `DEMO-${String(index + 1).padStart(4, "0")}` : null,
        invoiceDate: hasInvoice ? new Date(`${FISCAL_YEAR}-01-${String(10 + index).padStart(2, "0")}`) : null,
        ...amounts(sample.cents),
        paymentProofPath: proofPath,
        paidAt: isPaid ? new Date() : null,
        rejectionReason: isRejected ? "La cotización no coincide con el monto solicitado." : null,
        events: {
          create: [
            { actorId: requesterId, fromStatus: null, toStatus: initialStatus, comment: "Solicitud creada" },
            ...(sample.status !== initialStatus
              ? [{ actorId: financeId, fromStatus: initialStatus, toStatus: sample.status, comment: isPaid ? "Pago realizado" : "Solicitud rechazada" }]
              : []),
          ],
        },
      },
    });
  }

  console.log("Datos de prueba cargados.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());