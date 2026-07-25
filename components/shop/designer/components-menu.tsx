"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Check, X } from "lucide-react";
import type { RingDesign } from "@/components/shop-3d/ring-studio-config";
import {
  swatchFor,
  summaryFor,
  type ComponentGroup,
  type ComponentId,
} from "@/components/shop/atelier/designer-types";
import type {
  StudioGemstoneOption,
  StudioMaterialOption,
} from "@/lib/catalog/studio-options";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";
import { pressable } from "./constants";

type ComponentsMenuProps = {
  open: boolean;
  groups: ComponentGroup[];
  design: RingDesign;
  materials: StudioMaterialOption[];
  gemstones: StudioGemstoneOption[];
  currentId?: ComponentId;
  onSelect: (id: ComponentId) => void;
  onClose: () => void;
};

export function ComponentsMenu({
  open,
  groups,
  design,
  materials,
  gemstones,
  currentId,
  onSelect,
  onClose,
}: ComponentsMenuProps) {
  const [present, setPresent] = useState(open);
  const rootRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const count = groups.reduce((n, g) => n + g.components.length, 0);

  useEffect(() => {
    if (open) setPresent(true);
  }, [open]);

  useGSAP(
    () => {
      if (!present) return;
      const overlay = overlayRef.current;
      const sheet = sheetRef.current;
      if (!overlay || !sheet) return;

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
    { dependencies: [open, present], scope: rootRef },
  );

  useEffect(() => {
    if (!present) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [present, onClose]);

  if (!present) return null;

  return (
    <div ref={rootRef} className="fixed inset-0 z-50 flex flex-col justify-end">
      <button
        ref={overlayRef}
        type="button"
        aria-label="Dismiss menu"
        className="absolute inset-0 bg-ring-secondary/40 backdrop-blur-[3px]"
        onClick={onClose}
      />
      <div
        ref={sheetRef}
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
              Overview
            </p>
            <div className="flex items-baseline gap-3">
              <h2 className="font-serif text-3xl font-medium text-ring-primary md:text-4xl">
                Components
              </h2>
              <span className="font-serif text-2xl text-ring-accent/55 italic md:text-3xl">
                {count}
              </span>
            </div>
          </div>
          <button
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

        <div className="relative flex flex-col gap-10">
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
                  const swatch = swatchFor(
                    design,
                    comp.id,
                    materials,
                    gemstones,
                  );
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
                          style={{ backgroundColor: swatch ?? "#f2ece3" }}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block font-sans text-base text-ring-primary md:text-lg">
                            {comp.label}
                          </span>
                          <span className="mt-0.5 block truncate font-sans text-sm text-shop-muted">
                            {summaryFor(
                              design,
                              comp.id,
                              materials,
                              gemstones,
                            )}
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
            href="/collection"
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
