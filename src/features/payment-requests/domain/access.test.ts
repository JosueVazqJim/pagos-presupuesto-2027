import { describe, expect, it } from "vitest";
import { canViewRequest, type ViewContext } from "./access";

const base: ViewContext = {
  viewerId: "colaborador",
  viewerRole: "SOLICITANTE",
  requesterId: "colaborador",
  requesterSupervisorId: "supervisor",
};

describe("canViewRequest", () => {
  it("quien la registró puede verla", () => {
    expect(canViewRequest(base)).toBe(true);
  });

  it("su supervisor directo puede verla", () => {
    expect(canViewRequest({ ...base, viewerId: "supervisor", viewerRole: "SUPERVISOR" })).toBe(true);
  });

  it("Finanzas puede verla", () => {
    expect(canViewRequest({ ...base, viewerId: "finanzas", viewerRole: "FINANZAS" })).toBe(true);
  });

  it("otro colaborador no puede verla", () => {
    expect(canViewRequest({ ...base, viewerId: "otro" })).toBe(false);
  });

  it("otro supervisor no puede verla", () => {
    expect(canViewRequest({ ...base, viewerId: "otro-supervisor", viewerRole: "SUPERVISOR" })).toBe(false);
  });

  it("si la solicitud no tiene supervisor, un supervisor cualquiera no puede verla", () => {
    expect(
      canViewRequest({ ...base, requesterSupervisorId: null, viewerId: "supervisor", viewerRole: "SUPERVISOR" }),
    ).toBe(false);
  });
});
