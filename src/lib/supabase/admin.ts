import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "./config";

export const PAYMENT_PROOFS_BUCKET = "payment-proofs";

/**
 * Cliente con la llave secreta: omite RLS y tiene acceso total a Storage.
 * Solo se usa en el servidor, después de verificar los permisos del usuario en la aplicación.
 */
export function createSupabaseAdminClient() {
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) throw new Error("Falta la variable de entorno SUPABASE_SECRET_KEY");

  return createClient(supabaseConfig.url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
