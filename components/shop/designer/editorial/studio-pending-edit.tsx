"use client";

import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "@/components/ui/folio-dialogs";

export type ConfigurationCommit = "committed" | "unchanged" | "rejected";

export type PendingSurfaceEdit = {
  kind: "engraving" | "gemstone" | "size" | "shape";
  apply?: () => ConfigurationCommit;
  discard: () => void;
  reason?: string;
  applyLabel?: string;
};

const editNames: Record<PendingSurfaceEdit["kind"], string> = {
  engraving: "engraving", gemstone: "gemstone", size: "ring size", shape: "shape direction",
};

export function useStudioPendingEdit() {
  const edits = useRef(new Map<string, PendingSurfaceEdit>());
  const editRef = useRef<PendingSurfaceEdit>(undefined);
  const [status, setStatus] = useState<{ kind: PendingSurfaceEdit["kind"]; canApply: boolean; reason?: string; applyLabel?: string }>();
  const [destination, setDestination] = useState<string>();
  const [rejected, setRejected] = useState(false);
  const trigger = useRef<HTMLElement>(null);
  const keepEditing = useRef<HTMLButtonElement>(null);
  const intent = useRef<() => void>(undefined);
  const accepted = useRef(false);
  const resolving = useRef(false);

  const reflectPending = useCallback(() => {
    const edit = edits.current.values().next().value;
    editRef.current = edit;
    setStatus((previous) => {
      if (!edit) return undefined;
      const { kind, reason, applyLabel } = edit;
      const canApply = Boolean(edit.apply);
      return previous?.kind === kind && previous.canApply === canApply && previous.reason === reason &&
        previous.applyLabel === applyLabel ? previous : { kind, canApply, reason, applyLabel };
    });
  }, []);

  const register = useCallback((next?: PendingSurfaceEdit, source = "workspace") => {
    if (next) edits.current.set(source, next);
    else edits.current.delete(source);
    reflectPending();
  }, [reflectPending]);

  function request(proceed: () => void, next = "continuing") {
    if (intent.current) return;
    if (!editRef.current) { proceed(); return; }
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    intent.current = proceed;
    setRejected(false);
    setDestination(next);
  }

  function resolve(apply: boolean) {
    if (!intent.current || resolving.current || accepted.current) return;
    resolving.current = true;
    const entry = edits.current.entries().next().value;
    try {
      if (entry) {
        const [source, edit] = entry;
        if (apply) {
          const outcome = edit.apply?.();
          if (!outcome || outcome === "rejected") { setRejected(true); return; }
        } else edit.discard();
        if (edits.current.get(source) === edit) edits.current.delete(source);
        reflectPending();
      }
      setRejected(false);
      if (edits.current.size) return;
      accepted.current = true;
      setDestination(undefined);
    } catch {
      setRejected(true);
    } finally {
      resolving.current = false;
    }
  }

  const name = status ? editNames[status.kind] : "edit";
  const dialog = <OperationalDialog atelierMotion open={Boolean(destination)}
    title={status?.canApply ? status.applyLabel ? `${status.applyLabel}?` : "Keep your changes?" : `Finish your ${name}?`}
    description={status?.canApply ? `Confirm your ${name} changes before ${destination ?? "continuing"}.`
      : status?.reason ?? `Finish the current edit before ${destination ?? "continuing"}.`}
    onOpenChange={(open) => { if (!open) setDestination(undefined); }}
    onOpenAutoFocus={(event) => { event.preventDefault(); keepEditing.current?.focus({ preventScroll: true }); }}
    onCloseAutoFocus={(event) => {
      event.preventDefault();
      const proceed = accepted.current ? intent.current : undefined;
      intent.current = undefined;
      accepted.current = false;
      if (proceed) proceed();
      else if (trigger.current?.isConnected) trigger.current.focus({ preventScroll: true });
    }}
    actions={<>
      <Button type="button" variant="customer-primary" size="customer" disabled={!status?.canApply} onClick={() => resolve(true)}>
        {status?.applyLabel ?? "Apply changes"}
      </Button>
      <div className="flex flex-wrap justify-center gap-x-2">
        <Button ref={keepEditing} type="button" variant={status?.canApply ? "customer-secondary" : "customer-primary"}
          size="customer" onClick={() => setDestination(undefined)}>Keep editing</Button>
        <Button type="button" variant="customer-danger-link" size="customer" onClick={() => resolve(false)}>
          Discard changes
        </Button>
      </div>
    </>}>
    {rejected && <p role="alert" className="text-customer-error">
      {status?.reason ?? "This change couldn’t be applied. Your edit is still open."}
    </p>}
  </OperationalDialog>;
  return { register, request, pending: Boolean(status), editRef, dialog };
}
