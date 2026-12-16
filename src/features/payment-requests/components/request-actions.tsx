"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  authorizeRequestAction,
  payRequestAction,
  rejectRequestAction,
  type TransitionActionResult,
} from "../actions";
import { ACCEPTED_PROOF_TYPES, MAX_PROOF_SIZE_BYTES } from "../domain/proof-file";
import type { RequestAction } from "../domain/types";

type Props = {
  requestId: string;
  folio: number;
  /** Calculadas en el servidor con la máquina de estados; el servidor vuelve a validarlas al ejecutar. */
  actions: RequestAction[];
  size?: "sm" | "default";
};

type OpenDialog = "AUTORIZAR" | "RECHAZAR" | "PAGAR" | null;

export function RequestActions({ requestId, folio, actions, size = "sm" }: Props) {
  const [openDialog, setOpenDialog] = useState<OpenDialog>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (actions.length === 0) return null;

  const open = (dialog: OpenDialog) => {
    setError(null);
    setOpenDialog(dialog);
  };

  const run = (operation: () => Promise<TransitionActionResult>) => {
    setError(null);
    startTransition(async () => {
      const result = await operation();
      if (result.ok) {
        toast.success(result.message);
        setOpenDialog(null);
      } else {
        setError(result.error);
      }
    });
  };

  const handleAuthorize = (formData: FormData) =>
    run(() => authorizeRequestAction(requestId, String(formData.get("comment") ?? "")));

  const handleReject = (formData: FormData) =>
    run(() => rejectRequestAction(requestId, String(formData.get("reason") ?? "")));

  const handlePay = (formData: FormData) => {
    const proof = formData.get("proof");
    // Validación rápida en el navegador para no subir un archivo que el servidor rechazará.
    if (proof instanceof File && proof.size > MAX_PROOF_SIZE_BYTES) {
      setError("El comprobante no debe pesar más de 4 MB.");
      return;
    }
    formData.set("requestId", requestId);
    run(() => payRequestAction(formData));
  };

  const dialogProps = (dialog: Exclude<OpenDialog, null>) => ({
    open: openDialog === dialog,
    onOpenChange: (isOpen: boolean) => {
      if (!isPending) setOpenDialog(isOpen ? dialog : null);
    },
  });

  const errorMessage = error && (
    <p role="alert" className="text-sm text-destructive">
      {error}
    </p>
  );

  return (
    <div className="flex flex-wrap gap-2">
      {actions.includes("AUTORIZAR") && (
        <Button size={size} onClick={() => open("AUTORIZAR")}>
          Autorizar
        </Button>
      )}
      {actions.includes("PAGAR") && (
        <Button size={size} onClick={() => open("PAGAR")}>
          Registrar pago
        </Button>
      )}
      {actions.includes("RECHAZAR") && (
        <Button size={size} variant="outline" onClick={() => open("RECHAZAR")}>
          Rechazar
        </Button>
      )}

      <Dialog {...dialogProps("AUTORIZAR")}>
        <DialogContent>
          <form action={handleAuthorize} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Autorizar solicitud #{folio}</DialogTitle>
              <DialogDescription>
                La solicitud excede el presupuesto disponible. Al autorizarla, pasará a Finanzas para su pago.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Label htmlFor={`comment-${requestId}`}>Comentario (opcional)</Label>
              <Textarea id={`comment-${requestId}`} name="comment" maxLength={500} rows={3} />
            </div>
            {errorMessage}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenDialog(null)} disabled={isPending}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Autorizando…" : "Autorizar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog {...dialogProps("RECHAZAR")}>
        <DialogContent>
          <form action={handleReject} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Rechazar solicitud #{folio}</DialogTitle>
              <DialogDescription>El solicitante verá el motivo del rechazo.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Label htmlFor={`reason-${requestId}`}>Motivo</Label>
              <Textarea id={`reason-${requestId}`} name="reason" required minLength={5} maxLength={500} rows={3} />
            </div>
            {errorMessage}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenDialog(null)} disabled={isPending}>
                Cancelar
              </Button>
              <Button type="submit" variant="destructive" disabled={isPending}>
                {isPending ? "Rechazando…" : "Rechazar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog {...dialogProps("PAGAR")}>
        <DialogContent>
          <form action={handlePay} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Registrar pago de la solicitud #{folio}</DialogTitle>
              <DialogDescription>Adjunta el comprobante de la transferencia (PDF, PNG o JPG, máximo 4 MB).</DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Label htmlFor={`proof-${requestId}`}>Comprobante</Label>
              <Input id={`proof-${requestId}`} name="proof" type="file" accept={ACCEPTED_PROOF_TYPES} required />
            </div>
            {errorMessage}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenDialog(null)} disabled={isPending}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Registrando…" : "Confirmar pago"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
