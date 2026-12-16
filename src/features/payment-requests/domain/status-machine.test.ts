import { describe, expect, it } from "vitest";
import { availableActions, decideInitialStatus, resolveTransition, type ActionContext } from "./status-machine";

const REQUESTER = "colaborador";
const SUPERVISOR = "supervisor";
const OTHER_SUPERVISOR = "otro-supervisor";
const FINANCE = "finanzas";

const asSupervisor: ActionContext = {
  actorId: SUPERVISOR,
  actorRole: "SUPERVISOR",
  requesterId: REQUESTER,
  requesterSupervisorId: SUPERVISOR,
};

const asFinance: ActionContext = {
  actorId: FINANCE,
  actorRole: "FINANZAS",
  requesterId: REQUESTER,
  requesterSupervisorId: SUPERVISOR,
};

describe("resolveTransition", () => {
  it("el supervisor directo autoriza una solicitud por autorizar", () => {
    expect(resolveTransition("AUTORIZAR", "POR_AUTORIZAR", asSupervisor)).toEqual({ ok: true, to: "PENDIENTE" });
  });

  it("otro supervisor no puede autorizarla", () => {
    const context = { ...asSupervisor, actorId: OTHER_SUPERVISOR };
    expect(resolveTransition("AUTORIZAR", "POR_AUTORIZAR", context)).toEqual({ ok: false, reason: "FORBIDDEN" });
  });

  it("Finanzas no puede autorizar en lugar del supervisor", () => {
    expect(resolveTransition("AUTORIZAR", "POR_AUTORIZAR", asFinance)).toEqual({ ok: false, reason: "FORBIDDEN" });
  });

  it("Finanzas paga una solicitud pendiente", () => {
    expect(resolveTransition("PAGAR", "PENDIENTE", asFinance)).toEqual({ ok: true, to: "PAGADA" });
  });

  it("no se puede pagar una solicitud que no ha sido autorizada", () => {
    expect(resolveTransition("PAGAR", "POR_AUTORIZAR", asFinance)).toEqual({ ok: false, reason: "INVALID_TRANSITION" });
  });

  it.each(["PAGADA", "RECHAZADA"] as const)("una solicitud %s ya no cambia", (status) => {
    expect(resolveTransition("RECHAZAR", status, asFinance)).toEqual({ ok: false, reason: "INVALID_TRANSITION" });
  });

  it("el supervisor no puede pagar", () => {
    expect(resolveTransition("PAGAR", "PENDIENTE", asSupervisor)).toEqual({ ok: false, reason: "FORBIDDEN" });
  });

  it("segregación de funciones: Finanzas no puede pagar su propia solicitud", () => {
    const ownRequest = { ...asFinance, requesterId: FINANCE };
    expect(resolveTransition("PAGAR", "PENDIENTE", ownRequest)).toEqual({ ok: false, reason: "SELF_ACTION" });
  });
});

describe("availableActions", () => {
  it("el supervisor puede autorizar o rechazar", () => {
    expect(availableActions("POR_AUTORIZAR", asSupervisor)).toEqual(["AUTORIZAR", "RECHAZAR"]);
  });

  it("Finanzas puede rechazar o pagar una pendiente", () => {
    expect(availableActions("PENDIENTE", asFinance)).toEqual(["RECHAZAR", "PAGAR"]);
  });

  it("el solicitante no tiene acciones sobre su solicitud", () => {
    const asRequester: ActionContext = { ...asFinance, actorId: REQUESTER, actorRole: "SOLICITANTE" };
    expect(availableActions("PENDIENTE", asRequester)).toEqual([]);
  });
});

describe("decideInitialStatus", () => {
  it("dentro del presupuesto va directo a Finanzas", () => {
    expect(decideInitialStatus({ totalCents: 1_000, availableCents: 5_000, hasSupervisor: true })).toEqual({
      ok: true,
      status: "PENDIENTE",
    });
  });

  it("si excede el disponible requiere autorización", () => {
    expect(decideInitialStatus({ totalCents: 6_000, availableCents: 5_000, hasSupervisor: true })).toEqual({
      ok: true,
      status: "POR_AUTORIZAR",
    });
  });

  it("si excede y no hay supervisor, no se puede registrar", () => {
    expect(decideInitialStatus({ totalCents: 6_000, availableCents: 5_000, hasSupervisor: false })).toEqual({
      ok: false,
      reason: "NO_SUPERVISOR",
    });
  });
});
