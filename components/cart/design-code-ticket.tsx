"use client";

import { useState } from "react";
import { ArrowRight, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "@/components/ui/folio-dialogs";
import { DesignCodePreview } from "./design-code-preview";
import styles from "./cart.module.css";

export function DesignCodeTicket({ scope, disabled, onSaved }: Pick<Parameters<typeof DesignCodePreview>[0], "scope" | "disabled" | "onSaved">) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);

  return <section aria-label="Shared Design Code" className={styles.codeTool}>
    <span><Ticket size={17} aria-hidden /> Shared Design Code</span>
    <OperationalDialog open={open} onOpenChange={setOpen} pending={pending} size="input"
      title="Enter a Design Code" description="Preview the shared ring before adding a copy to your cart."
      trigger={<Button type="button" variant="customer-tertiary" size="customer" disabled={disabled}>Enter code <ArrowRight aria-hidden /></Button>}>
      <DesignCodePreview scope={scope} disabled={disabled} code={code} onCodeChange={setCode}
        onPendingChange={setPending} onSaved={(id) => { setOpen(false); onSaved(id); }} />
    </OperationalDialog>
  </section>;
}
