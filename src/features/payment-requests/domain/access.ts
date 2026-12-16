import type { Role } from "./types";

export type ViewContext = {
  viewerId: string;
  viewerRole: Role;
  requesterId: string;
  requesterSupervisorId: string | null;
};

/**
 * Quién puede consultar una solicitud: quien la registró, su supervisor directo y Finanzas.
 */
export function canViewRequest(context: ViewContext): boolean {
  return (
    context.viewerId === context.requesterId ||
    context.viewerId === context.requesterSupervisorId ||
    context.viewerRole === "FINANZAS"
  );
}
