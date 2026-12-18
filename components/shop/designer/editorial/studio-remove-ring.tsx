import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export type StudioRemoval = { id: string; number: number; name: string; saved: boolean; hasCreativeBrief?: boolean };

export function StudioRemoveRing({ target, disabled, onClose, onConfirm, restoreFocus }: {
  target?: StudioRemoval;
  disabled: boolean;
  onClose: () => void;
  onConfirm: (id: string) => void;
  restoreFocus: () => void;
}) {
  return <Dialog open={Boolean(target)} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent appearance="customer" className="border-ring-primary/20 bg-ring-background p-6"
      onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}>
      <DialogTitle className="font-serif text-2xl">Remove Ring 0{target?.number} from Studio?</DialogTitle>
      <p className="text-sm font-semibold">{target?.name}</p>
      <DialogDescription>{target?.saved ? "This ring will still be available in your cart."
        : "The unsaved selections for this ring will be discarded. Your other ring will keep its selections."}
        {target?.hasCreativeBrief && " This also removes the private creative brief for this ring."}
      </DialogDescription>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="customer-secondary" size="customer" onClick={onClose}>Keep ring</Button>
        <Button type="button" variant="customer-destructive" size="customer" disabled={disabled || !target}
          onClick={() => { if (target) onConfirm(target.id); }}>Remove ring</Button>
      </div>
    </DialogContent>
  </Dialog>;
}
