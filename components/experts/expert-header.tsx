"use client";

import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

interface ExpertHeaderProps {
  expertCount: number;
}

export function ExpertHeader({ expertCount }: ExpertHeaderProps) {
  return (
    <header className="mx-auto mb-12 max-w-2xl text-center">
      <span className={cn(tw.label, "mb-4 inline-block text-ring-accent/70")}>
        Atelier consultants
      </span>

      <h1 className="mb-4 font-serif text-4xl leading-[1.1] font-medium text-ring-primary md:text-5xl">
        Design & care specialists
      </h1>

      <p className={cn(tw.bodyLg, "mb-2 text-ring-primary/60")}>
        Book a session for ring design guidance, sizing, engraving options, and
        memory card setup.
      </p>

      <p className={cn(tw.bodySm, "text-ring-primary/45")}>
        {expertCount} consultant{expertCount !== 1 ? "s" : ""} available
      </p>
    </header>
  );
}
