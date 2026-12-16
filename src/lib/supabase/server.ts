import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { supabaseConfig } from "./config";

/**
 * Cliente de Supabase para Server Components, Server Actions y Route Handlers.
 * Lee y escribe la sesión en cookies httpOnly: el token nunca queda expuesto a JavaScript del navegador.
 */
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  // Al construirse, el cliente de Supabase carga la sesión y usa Date.now() para revisar si el
  // token expiró. Con Partial Prefetching las cookies pueden resolverse durante un prerender,
  // donde leer la hora no está permitido: io() deja todo lo que sigue para la petición real.
  // En peticiones reales, Server Actions y Route Handlers resuelve de inmediato.
  await io();

  return createServerClient(supabaseConfig.url, supabaseConfig.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Los Server Components no pueden escribir cookies; el proxy se encarga de refrescar la sesión.
        }
      },
    },
  });
}
