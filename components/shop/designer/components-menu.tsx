"use client";

import { useEffect, useId, useRef, useState } from "react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Check, X } from "lucide-react";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import type { StudioRingSummary } from "./draft-ring-switcher";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { pressable } from "./constants";

type ComponentsMenuProps<Step extends string> = {
  open: boolean;
  rings: StudioRingSummary[];
  activeRingId: string;
  groups: { id: string; label: string; components: { id: Step; label: string; value: string; swatch?: string }[] }[];
  currentId?: Step;
  collectionHref?: string;
  onSelectRing: (ringId: string) => void;
  onSelect: (id: Step) => void;
  onClose: () => void;
};

export function ComponentsMenu<Step extends string>({
  open,
  rings,
  activeRingId,
  groups,
  currentId,
  collectionHref = "/collection",
  onSelectRing,
  onSelect,
  onClose,
}: ComponentsMenuProps<Step>) {
  const [present, setPresent] = useState(open);
  const rootRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const count = groups.reduce((n, g) => n + g.components.length, 0);
  const activeRingIndex = Math.max(
    0,
    rings.findIndex((item) => item.id === activeRingId),
  );

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setPresent(true);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useGSAP(
    () => {
      if (!present) return;
      const overlay = overlayRef.current;
      const sheet = sheetRef.current;
      if (!overlay || !sheet) return;
      if (prefersReducedMotion()) {
        if (!open) setPresent(false);
        return;
      }

      if (open) {
        gsap.set(overlay, { opacity: 0 });
        gsap.set(sheet, { yPercent: 100 });
        gsap.to(overlay, {
          opacity: 1,
          duration: 0.35,
          ease: "power2.out",
        });
        gsap.to(sheet, {
          yPercent: 0,
          duration: 0.5,
          ease: "power3.out",
        });
        gsap.fromTo(
          sheet.querySelectorAll("[data-menu-item]"),
          { opacity: 0, y: 14 },
          {
            opacity: 1,
            y: 0,
            duration: 0.35,
            stagger: 0.028,
            delay: 0.12,
            ease: "power2.out",
          },
        );
      } else {
        gsap.to(overlay, {
          opacity: 0,
          duration: 0.28,
          ease: "power2.in",
        });
        gsap.to(sheet, {
          yPercent: 100,
          duration: 0.4,
          ease: "power3.in",
          onComplete: () => setPresent(false),
        });
      }
    },
    { dependencies: [open, present], scope: rootRef, revertOnUpdate: true },
  );

  useEffect(() => {
    if (!present || !open) return;
    const trigger = document.activeElement;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab") return;
      const controls = sheetRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]");
      if (!controls?.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if ((e.shiftKey && document.activeElement === first) || (!e.shiftKey && document.activeElement === last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
    };
  }, [present, open, onClose]);

  if (!present) return null;

  return (
    <div ref={rootRef} className="fixed inset-0 z-50 flex flex-col justify-end">
      <button
        ref={overlayRef}
        type="button"
        aria-label="Dismiss menu"
        tabIndex={-1}
        className="absolute inset-0 bg-ring-secondary/40 backdrop-blur-[3px]"
        onClick={onClose}
      />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        inert={!open}
        className="relative max-h-[78vh] overflow-y-auto rounded-t-[1.75rem] border-t border-ring-accent/20 bg-ring-background px-6 pt-7 pb-10 shadow-[0_-20px_60px_rgba(10,21,25,0.12)] will-change-transform md:px-10"
      >
        <div
          className="pointer-events-none absolute inset-0 rounded-t-[1.75rem] bg-[radial-gradient(ellipse_60%_40%_at_90%_0%,rgba(201,173,122,0.12),transparent_55%)]"
          aria-hidden
        />
        <div className="relative mb-9 flex items-start justify-between">
          <div>
            <p
              className={cn(
                tw.label,
                "mb-2.5 text-[11px] tracking-[0.36em] text-ring-accent md:text-xs",
              )}
            >
              Studio overview
            </p>
            <div className="flex items-baseline gap-3">
              <h2 id={titleId} className="font-serif text-3xl font-medium text-ring-primary md:text-4xl">
                Ring menu
              </h2>
              <span className="font-serif text-2xl text-ring-accent/55 italic md:text-3xl">
                {activeRingIndex + 1}/{rings.length}
              </span>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close components"
            onClick={onClose}
            className={cn(
              pressable,
              "flex size-11 items-center justify-center rounded-full border border-ring-accent/25 text-ring-primary hover:border-ring-accent/55",
            )}
          >
            <X size={18} />
          </button>
        </div>

        <div className="relative mb-9">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h3
              className={cn(
                tw.label,
                "text-[11px] tracking-[0.34em] text-shop-muted md:text-xs",
              )}
            >
              Choose a ring
            </h3>
            <span className="font-sans text-[10px] tracking-[0.14em] text-shop-muted uppercase">
              {rings.length === 1 ? "1 item" : "2 items"}
            </span>
          </div>
          <div
            className={cn(
              "grid gap-3",
              rings.length === 2 ? "md:grid-cols-2" : "max-w-xl",
            )}
          >
            {rings.map((item, index) => {
              const selected = item.id === activeRingId;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selected}
                  data-menu-item
                  onClick={() => onSelectRing(item.id)}
                  className={cn(
                    pressable,
                    "group flex min-w-0 items-center gap-4 rounded-2xl border p-4 text-left",
                    selected
                      ? "border-ring-primary bg-ring-primary text-white shadow-[0_12px_30px_rgba(10,21,25,0.12)]"
                      : "border-ring-accent/25 bg-white/45 text-ring-primary hover:border-ring-accent/60 hover:bg-white/70",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-xl border font-serif text-lg",
                      selected
                        ? "border-white/15 bg-white/10 text-ring-accent-soft"
                        : "border-ring-accent/20 bg-ring-accent/10 text-ring-primary",
                    )}
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        "block wrap-anywhere font-serif text-xl",
                        selected ? "text-white" : "text-ring-primary",
                      )}
                    >
                      {item.name}
                    </span>
                    <span
                      className={cn(
                        "mt-1 block truncate font-sans text-[10px] tracking-[0.14em] uppercase",
                        selected ? "text-white/55" : "text-shop-muted",
                      )}
                    >
                      {item.packageLabel}
                    </span>
                  </span>
                  {selected ? (
                    <Check
                      size={18}
                      className="shrink-0 text-ring-accent-soft"
                      strokeWidth={2.5}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="relative flex flex-col gap-10 border-t border-ring-accent/12 pt-8">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="font-serif text-2xl text-ring-primary">
              Ring {activeRingIndex + 1} components
            </h3>
            <span className="font-serif text-xl text-ring-accent/55 italic">
              {count}
            </span>
          </div>
          {groups.map((group) => (
            <section key={group.id}>
              <h3
                className={cn(
                  tw.label,
                  "mb-4 text-[11px] tracking-[0.34em] text-shop-muted md:text-xs",
                )}
              >
                {group.label}
              </h3>
              <ul className="grid grid-cols-1 gap-x-8 gap-y-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {group.components.map((comp) => {
                  const active = comp.id === currentId;
                  return (
                    <li key={comp.id} data-menu-item>
                      <button
                        type="button"
                        onClick={() => onSelect(comp.id)}
                        className={cn(
                          pressable,
                          "flex w-full items-center gap-3.5 rounded-xl border px-4 py-3.5 text-left",
                          active
                            ? "border-ring-accent/65 bg-white/75"
                            : "border-ring-accent/30 hover:border-ring-accent/55 hover:bg-white/45",
                        )}
                      >
                        <span
                          className="size-8 shrink-0 rounded-full border border-ring-primary/20 shadow-inner"
                          style={{ backgroundColor: comp.swatch ?? "#f2ece3" }}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block font-sans text-base text-ring-primary md:text-lg">
                            {comp.label}
                          </span>
                          <span className="mt-0.5 block wrap-anywhere font-sans text-sm text-shop-muted">
                            {comp.value}
                          </span>
                        </span>
                        {active && (
                          <Check
                            size={18}
                            className="shrink-0 text-ring-accent"
                            strokeWidth={2.5}
                          />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>

        <div className="relative mt-10 border-t border-ring-accent/12 pt-6">
          <Link
            href={collectionHref}
            className={cn(
              tw.label,
              "text-[11px] tracking-[0.34em] text-shop-muted transition-colors hover:text-ring-accent md:text-xs",
            )}
          >
            Change ring model
          </Link>
        </div>
      </div>
    </div>
  );
}
