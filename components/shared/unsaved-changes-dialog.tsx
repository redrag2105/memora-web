"use client";

import { useRef, type ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "@/components/ui/folio-dialogs";
import folio from "@/components/ui/folio.module.css";

interface UnsavedChangesDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onSave?: () => void;
  saving?: boolean;
  saveFailed?: boolean;
  saveLabel?: string;
  onCloseAutoFocus?: ComponentProps<typeof OperationalDialog>["onCloseAutoFocus"];
  title?: string;
  description?: string;
  cancelLabel?: string;
  confirmLabel?: string;
}

export function UnsavedChangesDialog({
  isOpen,
  onClose,
  onConfirm,
  onSave,
  saving,
  saveFailed,
  saveLabel = "Save and leave",
  onCloseAutoFocus,
  title = "Unsaved changes",
  description = "You can keep working here or discard the changes in progress.",
  cancelLabel = "Keep designing",
  confirmLabel = "Discard changes",
}: UnsavedChangesDialogProps) {
  const keep = useRef<HTMLButtonElement>(null);
  return (
    <OperationalDialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }} pending={saving}
      title={title} description={description} onCloseAutoFocus={onCloseAutoFocus}
      onOpenAutoFocus={(event) => { event.preventDefault(); keep.current?.focus({ preventScroll: true }); }}
      actions={<>
        {onSave && <Button type="button" variant="customer-primary" size="customer" pending={saving}
          pendingLabel="Saving…" onClick={onSave}>{saveLabel}</Button>}
        <div className={folio.salonAlternatives}>
          <Button ref={keep} type="button" variant={onSave ? "customer-tertiary" : "customer-primary"} size="customer"
            disabled={saving} onClick={onClose}>{cancelLabel}</Button>
          <Button type="button" variant="customer-danger-link" size="customer" disabled={saving}
            onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </>}>
      {saveFailed && <p role="alert" className="text-center text-sm text-customer-error">The save could not be confirmed. Your edits are still here.</p>}
    </OperationalDialog>
  );
}
