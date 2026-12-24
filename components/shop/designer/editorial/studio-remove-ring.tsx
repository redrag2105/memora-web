import { StandardConfirmation } from "@/components/ui/folio-dialogs";

export type StudioRemoval = { id: string; number: number; name: string; saved: boolean; hasCreativeBrief?: boolean };

export function StudioRemoveRing({ target, disabled, onClose, onConfirm, restoreFocus }: {
  target?: StudioRemoval;
  disabled: boolean;
  onClose: () => void;
  onConfirm: (id: string) => boolean;
  restoreFocus: () => void;
}) {
  const description = target?.saved ? "This ring will still be available in your cart."
    : "This discards the unsaved selections for this ring. Your other ring keeps its selections.";
  return <StandardConfirmation atelierMotion open={Boolean(target)} onOpenChange={(open) => { if (!open) onClose(); }}
    destructive disabled={disabled || !target} title={`Remove Ring ${String(target?.number ?? "").padStart(2, "0")} from Studio?`}
    description={target?.hasCreativeBrief ? `${description} This also removes this ring’s private creative brief from this workspace.` : description}
    cancelLabel="Keep ring" confirmLabel="Remove ring"
    onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}
    onConfirm={() => Boolean(target && onConfirm(target.id))}>
    <p className="text-center font-semibold">{target?.name}</p>
  </StandardConfirmation>;
}
