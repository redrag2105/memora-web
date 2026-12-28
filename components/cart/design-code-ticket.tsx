"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Info, Ticket } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { OperationalDialog } from "@/components/ui/folio-dialogs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { DesignCodePreview } from "./design-code-preview";

export function DesignCodeTicket({ scope, disabled, onSaved }: Pick<Parameters<typeof DesignCodePreview>[0], "scope" | "disabled" | "onSaved">) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <section aria-label="Design Code" data-design-ticket-open={open}
      className="min-w-0 border-t border-customer-border/35 text-customer-ink">
      <div className="grid grid-cols-[minmax(0,1fr)_2.75rem] items-center gap-x-1 pl-2 pr-3">
        <OperationalDialog open={open} onOpenChange={setOpen} pending={pending} size="input"
          title="Enter a Design Code" description="Preview the shared ring before adding a copy to your cart."
          trigger={<button type="button" disabled={disabled}
            className={cn(customerUi.focus, "flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-sm text-left -outline-offset-2 disabled:opacity-60")}>
            <Ticket size={17} aria-hidden className="shrink-0 text-customer-warning" />
            <span className="flex-1 py-2 text-sm leading-tight font-semibold">
              Add a saved design <small className="mt-1 block text-xs font-normal text-customer-muted" aria-hidden="true">Have a Design Code?</small>
            </span>
          </button>}>
          <DesignCodePreview scope={scope} disabled={disabled} code={code} onCodeChange={setCode}
            onPendingChange={setPending} onSaved={(id) => { setOpen(false); onSaved(id); }} />
        </OperationalDialog>
        <DesignCodeInfo />
      </div>
    </section>
  );
}

function DesignCodeInfo() {
  const [open, setOpen] = useState(false);
  const pinned = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const title = useId();

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  function reveal() {
    clearTimeout(closeTimer.current);
    setOpen(true);
  }

  function leave() {
    clearTimeout(closeTimer.current);
    if (!pinned.current) closeTimer.current = setTimeout(() => setOpen(false), 140);
  }

  return (
    <Popover open={open} onOpenChange={(next) => {
      clearTimeout(closeTimer.current);
      if (!next) pinned.current = false;
      setOpen(next);
    }}>
      <PopoverTrigger asChild>
        <button type="button" aria-label="How to use a Design Code"
          className={buttonVariants({ variant: "customer-icon", size: "customer-icon",
            className: "text-customer-secondary" })}
          onPointerEnter={(event) => { if (event.pointerType === "mouse") reveal(); }}
          onPointerLeave={(event) => {
            if (event.pointerType === "mouse" && !event.currentTarget.matches(":focus-visible")) leave();
          }}
          onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) reveal(); }}
          onBlur={leave}
          onClick={(event) => {
            event.preventDefault();
            clearTimeout(closeTimer.current);
            pinned.current = !pinned.current;
            setOpen(pinned.current);
          }}>
          <Info size={15} aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" align="end" sideOffset={5} collisionPadding={12} motion="slide" aria-labelledby={title}
        onOpenAutoFocus={(event) => event.preventDefault()} onCloseAutoFocus={(event) => event.preventDefault()}
        onPointerEnter={() => clearTimeout(closeTimer.current)} onPointerLeave={leave}
        className="z-[70] w-64 max-w-[calc(100vw-1.5rem)] gap-1 rounded-xl border border-customer-border/35 bg-customer-surface p-3.5 text-customer-ink shadow-sm ring-0">
        <p id={title} className="font-semibold">How it works</p>
        <p className="leading-relaxed text-customer-secondary">Enter a Design Code someone shared with you. Preview the ring and add a copy to your cart.</p>
      </PopoverContent>
    </Popover>
  );
}
