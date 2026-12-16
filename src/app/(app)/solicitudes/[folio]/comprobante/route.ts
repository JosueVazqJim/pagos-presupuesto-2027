import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createSupabaseAdminClient, PAYMENT_PROOFS_BUCKET } from "@/lib/supabase/admin";
import { canViewRequest } from "@/features/payment-requests/domain/access";
import { getRequestByFolio } from "@/features/payment-requests/queries";

/** Vigencia del enlace firmado: suficiente para abrir el archivo, demasiado corta para compartirlo. */
const SIGNED_URL_TTL_SECONDS = 60;

/**
 * Descarga del comprobante. El bucket es privado: se verifica el permiso en la aplicación
 * y se redirige a una URL firmada de corta duración.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ folio: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("No autorizado", { status: 401 });

  const folio = Number((await params).folio);
  const request = Number.isInteger(folio) && folio > 0 ? await getRequestByFolio(folio) : null;

  const allowed =
    request !== null &&
    canViewRequest({
      viewerId: user.id,
      viewerRole: user.role,
      requesterId: request.requester.id,
      requesterSupervisorId: request.requester.supervisorId,
    });

  // Misma respuesta si no existe o si no tiene permiso: no revela qué folios existen.
  if (!allowed || !request?.paymentProofPath) {
    return new NextResponse("No encontrado", { status: 404 });
  }

  const { data, error } = await createSupabaseAdminClient()
    .storage.from(PAYMENT_PROOFS_BUCKET)
    .createSignedUrl(request.paymentProofPath, SIGNED_URL_TTL_SECONDS);

  if (error || !data) {
    console.error("[comprobante] No se pudo firmar la URL", { folio, error });
    return new NextResponse("No se pudo obtener el comprobante", { status: 500 });
  }

  return NextResponse.redirect(data.signedUrl);
}