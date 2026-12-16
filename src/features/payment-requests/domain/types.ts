/**
 * Tipos del dominio. Son independientes de Prisma a propósito: el dominio no depende
 * de la infraestructura. Los enums generados por Prisma son compatibles con estos tipos.
 */
export type RequestStatus = "POR_AUTORIZAR" | "PENDIENTE" | "PAGADA" | "RECHAZADA";

export type Role = "SOLICITANTE" | "SUPERVISOR" | "FINANZAS";

export type RequestAction = "AUTORIZAR" | "RECHAZAR" | "PAGAR";
