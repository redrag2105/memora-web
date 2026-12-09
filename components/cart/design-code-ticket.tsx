"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Info, Ticket } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { DesignCodePreview } from "./design-code-preview";

const disclosureMotion = "grid min-w-0 motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-250 motion-safe:ease-out";

export function DesignCodeTicket(props: Parameters<typeof DesignCodePreview>[0]) {
  const [open, setOpen] = useState(false);
  const content = useId();
  const heading = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLDivElement>(null);

  function toggle() {
    if (open && body.current?.contains(document.activeElement)) trigger.current?.focus({ preventScroll: true });
    setOpen((value) => !value);
  }

  return (
    <section aria-labelledby={heading} data-design-ticket-open={open}
      className="min-w-0 rounded-[14px] border border-customer-accent/35 bg-customer-accent/13 text-customer-ink motion-safe:transition-colors hover:border-customer-accent/55">
      <div className="grid grid-cols-[auto_max-content_1.75rem_minmax(0,1fr)_auto] grid-rows-[1.75rem_auto] items-center gap-x-1 px-3.5 py-3">
        <button ref={trigger} type="button" aria-expanded={open} aria-controls={content} onClick={toggle}
          className={cn(customerUi.focus, "col-span-full row-span-2 row-start-1 grid min-h-11 cursor-pointer grid-cols-subgrid grid-rows-subgrid items-center rounded-lg text-left -outline-offset-2")}>
          <Ticket size={19} aria-hidden className="mr-1 text-customer-warning" />
          <span id={heading} className="col-start-2 row-start-1 text-sm font-semibold">Design Code</span>
          <span className="col-span-3 col-start-2 row-start-2 min-w-0 pb-0.5 text-xs leading-tight text-customer-secondary">Preview a shared design</span>
          <ChevronDown size={16} aria-hidden
            className={cn("col-start-5 row-start-1 motion-safe:transition-transform motion-safe:duration-250", open && "rotate-180")} />
        </button>
        <DesignCodeInfo />
      </div>
      <div ref={body} id={content} inert={!open} className={cn(disclosureMotion, open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
        <div className="min-h-0 overflow-hidden">
          <div className="mx-3.5 border-t border-dashed border-customer-border/45 py-3.5 [&_:focus]:scroll-mt-24">
            <DesignCodePreview {...props} />
          </div>
        </div>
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
          className={cn(customerUi.focus, "relative z-10 col-start-3 row-start-1 grid size-7 cursor-pointer items-center justify-start rounded-full pl-1 text-customer-secondary hover:text-customer-ink")}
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
