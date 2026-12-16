import { describe, expect, it } from "vitest";
import { MAX_PROOF_SIZE_BYTES, validateProofFile } from "./proof-file";

const PDF_HEADER = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
const PNG_HEADER = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
const JPEG_HEADER = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);

describe("validateProofFile", () => {
  it.each([
    ["application/pdf", PDF_HEADER, "pdf"],
    ["image/png", PNG_HEADER, "png"],
    ["image/jpeg", JPEG_HEADER, "jpg"],
  ])("acepta %s y le asigna la extensión correcta", (type, header, extension) => {
    expect(validateProofFile({ size: 1000, type, header })).toEqual({ ok: true, extension, contentType: type });
  });

  it("rechaza un archivo vacío", () => {
    expect(validateProofFile({ size: 0, type: "application/pdf", header: PDF_HEADER })).toEqual({ ok: false, reason: "EMPTY" });
  });

  it("acepta exactamente el tamaño máximo y rechaza un byte más", () => {
    expect(validateProofFile({ size: MAX_PROOF_SIZE_BYTES, type: "application/pdf", header: PDF_HEADER }).ok).toBe(true);
    expect(validateProofFile({ size: MAX_PROOF_SIZE_BYTES + 1, type: "application/pdf", header: PDF_HEADER })).toEqual({
      ok: false,
      reason: "TOO_LARGE",
    });
  });

  it("rechaza tipos no permitidos", () => {
    expect(validateProofFile({ size: 100, type: "application/x-msdownload", header: PDF_HEADER })).toEqual({
      ok: false,
      reason: "UNSUPPORTED_TYPE",
    });
  });

  it("detecta un archivo disfrazado: dice ser PDF pero su contenido no lo es", () => {
    const executableHeader = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]); // "MZ": ejecutable de Windows
    expect(validateProofFile({ size: 100, type: "application/pdf", header: executableHeader })).toEqual({
      ok: false,
      reason: "CONTENT_MISMATCH",
    });
  });
});
