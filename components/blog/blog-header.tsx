"use client";

import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

interface BlogHeaderProps {
  title?: string;
  description?: string;
}

export function BlogHeader({
  title = "BioRing journal",
  description = "Stories on craft, biometrics, memory cards, and the atelier experience.",
}: BlogHeaderProps) {
  return (
    <header className="mx-auto mb-16 max-w-2xl text-center">
      <span className={cn(tw.label, "mb-4 inline-block text-ring-accent/70")}>
        Editorial
      </span>

      <h1 className="mb-6 font-serif text-4xl leading-[1.1] font-medium text-ring-primary md:text-5xl lg:text-6xl">
        {title}
      </h1>

      <p className={cn(tw.bodyLg, "text-ring-primary/60")}>{description}</p>

      <div className="mt-8 flex justify-center">
        <div className={tw.headLine} />
      </div>
    </header>
  );
}
