"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import commerce from "@/components/ui/luminous-commerce.module.css";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { cn } from "@/lib/utils";
import styles from "./my-designs.module.css";

export type TheatreEntry = { id: string; title: string; url: string };

export function DesignTheatre({ open, entries, selectedId, onClose, onSelect, restoreFocus, children }: {
  open: boolean;
  entries: readonly TheatreEntry[];
  selectedId?: string;
  onClose: () => void;
  onSelect: (id: string) => void;
  restoreFocus: () => void;
  children: ReactNode;
}) {
  const close = useRef<HTMLButtonElement>(null);
  const reel = useRef<HTMLDivElement>(null);
  const current = entries.findIndex(({ id }) => id === selectedId);
  useLayoutEffect(() => {
    const node = reel.current;
    const active = node?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!node || !active) return;
    const item = active.getBoundingClientRect();
    const strip = node.getBoundingClientRect();
    if (item.left < strip.left || item.right > strip.right) {
      node.scrollBy({ left: item.left - strip.left - (strip.width - item.width) / 2,
        behavior: prefersReducedMotion() ? "instant" : "smooth" });
    }
  }, [current, open, entries.length]);

  function choose(index: number, focus = false) {
    const entry = entries[index];
    if (!entry) return;
    onSelect(entry.id);
    if (focus) (reel.current?.children[index] as HTMLElement | undefined)?.focus({ preventScroll: true });
  }

  return <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
    <DialogContent className={cn(commerce.page, styles.theatre)} overlayClassName={styles.theatreBackdrop}
      showCloseButton={false} aria-describedby={undefined} data-lenis-prevent=""
      onOpenAutoFocus={(event) => { event.preventDefault(); close.current?.focus({ preventScroll: true }); }}
      onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}>
      <div className={styles.theatreHeader}>
        <div>
          <DialogTitle>My Designs / Design Theatre</DialogTitle>
          <p aria-live="polite">{current >= 0 ? `${current + 1} of ${entries.length} previews on this page` : "Preview unavailable"}</p>
        </div>
        <DialogClose asChild>
          <Button ref={close} type="button" variant="customer-secondary" size="customer" aria-label="Close view">
            <X aria-hidden /><span>Close view</span>
          </Button>
        </DialogClose>
      </div>
      {children}
      {entries.length > 0 && <div className={styles.theatreControls} role="group" aria-label="Browse design previews">
        <Button type="button" variant="customer-secondary" size="customer" aria-label="Previous preview"
          aria-disabled={current <= 0} onClick={() => choose(current - 1)}><ArrowLeft aria-hidden /><span>Previous</span></Button>
        <div ref={reel} className={styles.theatreReel} onKeyDown={(event) => {
          const index = event.key === "Home" ? 0 : event.key === "End" ? entries.length - 1
            : event.key === "ArrowLeft" ? current - 1 : event.key === "ArrowRight" ? current + 1 : undefined;
          if (index === undefined) return;
          event.preventDefault();
          choose(index, true);
        }}>
          {entries.map(({ id, title, url }, index) => <button key={id} type="button" aria-pressed={id === selectedId}
            aria-label={`Preview ${index + 1}: ${title}`} tabIndex={id === selectedId ? 0 : -1} onClick={() => choose(index)}>
            <Image src={url} alt="" width={58} height={58} unoptimized />
          </button>)}
        </div>
        <Button type="button" variant="customer-secondary" size="customer" aria-label="Next preview"
          aria-disabled={current >= entries.length - 1} onClick={() => choose(current + 1)}><span>Next</span><ArrowRight aria-hidden /></Button>
      </div>}
    </DialogContent>
  </Dialog>;
}
