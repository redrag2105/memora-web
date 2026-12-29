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
  const editorFocus = useRef(new Map<string, HTMLElement>());
  const editRef = useRef<PendingSurfaceEdit>(undefined);
  const [status, setStatus] = useState<{ kind: PendingSurfaceEdit["kind"]; canApply: boolean; reason?: string; applyLabel?: string }>();
  const [destination, setDestination] = useState<string>();
  const [rejected, setRejected] = useState(false);
  const [exitView, setExitView] = useState<{ status: typeof status; destination: string; rejected: boolean }>();
  const trigger = useRef<HTMLElement>(null);
  const restoreEditor = useRef<HTMLElement>(null);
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
    if (next) {
      if (!edits.current.has(source) && document.activeElement instanceof HTMLElement) {
        editorFocus.current.set(source, document.activeElement);
      }
      edits.current.set(source, next);
    } else {
      edits.current.delete(source);
      editorFocus.current.delete(source);
    }
    reflectPending();
  }, [reflectPending]);

  function request(proceed: () => void, next = "continuing") {
    if (intent.current) return;
    if (!editRef.current) { proceed(); return; }
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const source = edits.current.keys().next().value;
    restoreEditor.current = source ? editorFocus.current.get(source) ?? null : null;
    intent.current = proceed;
    setRejected(false);
    setDestination(next);
  }

  function close() {
    if (!destination) return;
    setExitView({ status, destination, rejected });
    setDestination(undefined);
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
        editorFocus.current.delete(source);
        reflectPending();
      }
      setRejected(false);
      if (edits.current.size) return;
      accepted.current = true;
      close();
    } catch {
      setRejected(true);
    } finally {
      resolving.current = false;
    }
  }

  const view = destination ? { status, destination, rejected } : exitView;
  const edit = view?.status;
  const saving = view?.destination === "saving your draft";
  const name = edit ? editNames[edit.kind] : "edit";
  const dialog = <OperationalDialog atelierMotion open={Boolean(destination)}
    title={edit?.canApply ? edit.applyLabel ? `${edit.applyLabel}?` : "Keep your changes?" : `Finish your ${name}?`}
    description={edit?.canApply ? `Resolve this ${name} edit before ${view?.destination ?? "continuing"}.`
      : edit?.reason ?? `Finish the current edit before ${view?.destination ?? "continuing"}.`}
    onOpenChange={(open) => { if (!open) close(); }}
    onOpenAutoFocus={(event) => { event.preventDefault(); keepEditing.current?.focus({ preventScroll: true }); }}
    onCloseAutoFocus={(event) => {
      event.preventDefault();
      const proceed = accepted.current ? intent.current : undefined;
      intent.current = undefined;
      accepted.current = false;
      if (proceed) request(proceed, view?.destination);
      else {
        const source = edits.current.keys().next().value;
        const field = source ? editorFocus.current.get(source) ?? restoreEditor.current : restoreEditor.current;
        const target = field?.isConnected && field !== document.body ? field : trigger.current;
        if (target?.isConnected) target.focus({ preventScroll: true });
      }
    }}
    actions={<>
      {edit?.canApply && <Button type="button" variant="customer-primary" size="customer" onClick={() => resolve(true)}>
        {saving ? "Apply and save" : edit.applyLabel ?? "Apply changes"}
      </Button>}
      <div className="flex flex-wrap justify-center gap-x-2">
        <Button ref={keepEditing} type="button" variant={edit?.canApply ? "customer-secondary" : "customer-primary"}
          size="customer" onClick={close}>Keep editing</Button>
        <Button type="button" variant="customer-danger-link" size="customer" onClick={() => resolve(false)}>
          {saving ? "Save without these changes" : edit?.canApply ? "Discard changes" : "Discard changes and continue"}
        </Button>
      </div>
    </>}>
    {view?.rejected && <p role="alert" data-studio-danger="" className="text-customer-error">
      {edit?.reason ?? "This change couldn’t be applied. Your edit is still open."}
    </p>}
  </OperationalDialog>;
  return { register, request, pending: Boolean(status), editRef, dialog };
}
