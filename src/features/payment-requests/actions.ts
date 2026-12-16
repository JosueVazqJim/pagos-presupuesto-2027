"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createRequestSchema } from "./schemas";
import { createPaymentRequest } from "./service";

export type CreateRequestFormState = {
  error?: string;
  fieldErrors?: Partial<Record<string, string[]>>;
};

/**
 * Capa de aplicación: autentica, valida la entrada y delega el caso de uso.
 * No contiene reglas de negocio.
 */
export async function createPaymentRequestAction(
  _previous: CreateRequestFormState,
  formData: FormData,
): Promise<CreateRequestFormState> {
  const user = await requireUser();

  const parsed = createRequestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: "Revisa los campos marcados.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  let result;
  try {
    result = await createPaymentRequest(user, parsed.data);
  } catch (error) {
    console.error("[createPaymentRequest]", { userId: user.id, error });
    return { error: "No se pudo registrar la solicitud. Intenta de nuevo." };
  }

  if (!result.ok) return { error: result.error };

  revalidatePath("/solicitudes");
  redirect(`/solicitudes/${result.data.folio}`);
}
