import { exceedsAvailableBudget } from "./budget";
import type { RequestAction, RequestStatus, Role } from "./types";

/** Quién intenta actuar sobre qué solicitud. */
export type ActionContext = {
  actorId: string;
  actorRole: Role;
  requesterId: string;
  requesterSupervisorId: string | null;
};

type Transition = {
  action: RequestAction;
  from: RequestStatus;
  to: RequestStatus;
  isAllowed: (context: ActionContext) => boolean;
};

const isRequesterSupervisor = (context: ActionContext) =>
  context.requesterSupervisorId !== null && context.actorId === context.requesterSupervisorId;

const isFinance = (context: ActionContext) => context.actorRole === "FINANZAS";

/**
 * Única fuente de verdad del flujo. Agregar una transición es agregar una fila.
 */
const TRANSITIONS: readonly Transition[] = [
  { action: "AUTORIZAR", from: "POR_AUTORIZAR", to: "PENDIENTE", isAllowed: isRequesterSupervisor },
  { action: "RECHAZAR", from: "POR_AUTORIZAR", to: "RECHAZADA", isAllowed: isRequesterSupervisor },
  { action: "RECHAZAR", from: "PENDIENTE", to: "RECHAZADA", isAllowed: isFinance },
  { action: "PAGAR", from: "PENDIENTE", to: "PAGADA", isAllowed: isFinance },
];

export type TransitionResult =
  | { ok: true; to: RequestStatus }
  | { ok: false; reason: "INVALID_TRANSITION" | "FORBIDDEN" | "SELF_ACTION" };

/**
 * Decide si una acción es válida. Segregación de funciones: nadie puede autorizar,
 * pagar ni rechazar su propia solicitud.
 */
export function resolveTransition(
  action: RequestAction,
  currentStatus: RequestStatus,
  context: ActionContext,
): TransitionResult {
  const transition = TRANSITIONS.find((item) => item.action === action && item.from === currentStatus);
  if (!transition) return { ok: false, reason: "INVALID_TRANSITION" };
  if (context.actorId === context.requesterId) return { ok: false, reason: "SELF_ACTION" };
  if (!transition.isAllowed(context)) return { ok: false, reason: "FORBIDDEN" };
  return { ok: true, to: transition.to };
}

/** Acciones que la persona puede ejecutar sobre la solicitud: sirve para mostrar u ocultar botones. */
export function availableActions(currentStatus: RequestStatus, context: ActionContext): RequestAction[] {
  return TRANSITIONS.filter((transition) => transition.from === currentStatus)
    .filter((transition) => resolveTransition(transition.action, currentStatus, context).ok)
    .map((transition) => transition.action);
}

export type InitialStatusResult =
  | { ok: true; status: RequestStatus }
  | { ok: false; reason: "NO_SUPERVISOR" };

/**
 * Estatus con el que nace una solicitud: si cabe en el disponible va directo a Finanzas;
 * si lo excede, necesita a un supervisor que la autorice.
 */
export function decideInitialStatus(params: {
  totalCents: number;
  availableCents: number;
  hasSupervisor: boolean;
}): InitialStatusResult {
  if (!exceedsAvailableBudget(params.totalCents, params.availableCents)) {
    return { ok: true, status: "PENDIENTE" };
  }
  if (!params.hasSupervisor) return { ok: false, reason: "NO_SUPERVISOR" };
  return { ok: true, status: "POR_AUTORIZAR" };
}
