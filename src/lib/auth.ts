import "server-only";
import { cache } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import type { Role } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  supervisorId: string | null;
  department: { id: string; name: string };
};

/** Página de inicio de cada rol. */
export const HOME_BY_ROLE: Record<Role, string> = {
  SOLICITANTE: "/solicitudes",
  SUPERVISOR: "/autorizaciones",
  FINANZAS: "/finanzas",
};

/**
 * Usuario autenticado con su perfil, o null.
 * `cache` evita repetir la consulta si varios componentes la piden en la misma petición.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createSupabaseServerClient();
  // getClaims() usa Date.now() para revisar si el token expiró. Con Partial Prefetching
  // las cookies pueden resolverse durante un prerender, así que io() deja esa lectura
  // (y la consulta a la base de datos) para el momento de la petición real.
  await io();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const profile = await prisma.profile.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      supervisorId: true,
      department: { select: { id: true, name: true } },
    },
  });

  return profile;
});

/** Exige sesión; si no hay, manda al login. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Exige uno de los roles indicados; si no lo tiene, lo regresa a su página de inicio. */
export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect(HOME_BY_ROLE[user.role]);
  return user;
}
