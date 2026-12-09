"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown, Info, Ticket } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { DesignCodePreview } from "./design-code-preview";

const disclosureMotion = "grid min-w-0 motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-250 motion-safe:ease-out";

export function DesignCodeTicket(props: Parameters<typeof DesignCodePreview>[0]) {
  const [open, setOpen] = useState(false);
  const content = useId();
  const heading = useId();
  const ticket = useRef<HTMLElement>(null);
  const toggle = () => setOpen((value) => !value);
  useLayoutEffect(() => {
    const element = ticket.current;
    if (open && element && element.getBoundingClientRect().top < 80) {
      element.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [open]);

  return (
    <section ref={ticket} aria-labelledby={heading} data-design-ticket-open={open}
      className="min-w-0 scroll-mt-24 rounded-xl border border-customer-accent/35 bg-customer-accent/13 text-customer-ink motion-safe:transition-colors hover:border-customer-accent/55">
      <div className="relative flex items-center">
        <button type="button" aria-expanded={open} aria-controls={content} onClick={toggle}
          className={cn(customerUi.focus, "flex min-h-12 items-center gap-2.5 rounded-lg pl-3.5 text-left text-sm font-semibold outline-offset-[-2px] after:absolute after:inset-0 after:rounded-t-xl")}>
          <Ticket size={19} aria-hidden className="shrink-0 text-customer-warning" />
          <span id={heading}>Design Code</span>
        </button>
        <div className="relative">
          <DesignCodeInfo />
        </div>
        <ChevronDown size={16} aria-hidden className={cn("pointer-events-none absolute right-3.5 motion-safe:transition-transform motion-safe:duration-250", open && "rotate-180")} />
      </div>
      <div className="mx-3.5 border-t border-dashed border-customer-border/45" />
      <div inert={open} className={cn(disclosureMotion, open ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100")}>
        <div className="min-h-0 overflow-hidden">
          <button type="button" aria-expanded={open} aria-controls={content} onClick={toggle}
            className={cn(customerUi.focus, "group flex min-h-11 w-full items-center justify-between gap-2 rounded-b-xl px-3.5 py-2 text-left text-sm text-customer-secondary outline-offset-[-2px] hover:text-customer-ink")}>
            Preview a shared design
            <ArrowRight size={16} aria-hidden className="shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
      <div id={content} inert={!open} className={cn(disclosureMotion, open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
        <div className="min-h-0 overflow-hidden">
          <div className="p-3.5">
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
  const title = useId();
  return (
    <Popover open={open} onOpenChange={(next) => {
      if (!next) pinned.current = false;
      setOpen(next);
    }}>
      <PopoverTrigger asChild>
        <button type="button" aria-label="How to use a Design Code"
          className={cn(customerUi.focus, "grid size-11 place-items-center rounded-full text-customer-secondary hover:text-customer-ink")}
          onPointerEnter={(event) => { if (event.pointerType === "mouse") setOpen(true); }}
          onPointerLeave={(event) => { if (!pinned.current && !event.currentTarget.matches(":focus-visible")) setOpen(false); }}
          onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) setOpen(true); }}
          onBlur={() => { if (!pinned.current) setOpen(false); }}
          onClick={(event) => {
            event.preventDefault();
            pinned.current = !pinned.current;
            setOpen(pinned.current);
          }}>
          <Info size={15} aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" align="end" sideOffset={5} collisionPadding={12} motion="slide" aria-labelledby={title}
        onOpenAutoFocus={(event) => event.preventDefault()} onCloseAutoFocus={(event) => event.preventDefault()}
        className="z-[70] w-64 max-w-[calc(100vw-1.5rem)] gap-1 rounded-xl border border-customer-border/35 bg-customer-surface p-3.5 text-customer-ink shadow-sm ring-0">
        <p id={title} className="font-semibold">How it works</p>
        <p className="leading-relaxed text-customer-secondary">Enter a Design Code someone shared with you. Preview the ring and add a copy to your cart.</p>
      </PopoverContent>
    </Popover>
  );
}
