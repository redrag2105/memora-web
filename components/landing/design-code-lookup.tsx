"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

type DesignCodeLookupProps = {
  className?: string;
};

export function DesignCodeLookup({ className }: DesignCodeLookupProps) {
  return (
    <Link
      href="/order-status"
      data-hero-cta
      className={cn(
        "inline-flex min-h-[50px] min-w-[220px] items-center justify-center gap-3 rounded-full border border-ring-accent-soft/24 bg-ring-secondary/42 px-7 py-3.5 font-sans text-[10px] font-medium tracking-[0.32em] text-ring-accent-soft/76 uppercase shadow-[inset_0_1px_0_rgba(250,248,245,0.1)] backdrop-blur-md transition-[color,background-color,border-color,translate] duration-500 hover:-translate-y-0.5 hover:border-ring-accent-soft/48 hover:bg-ring-secondary/62 hover:text-ring-accent-soft focus-visible:ring-2 focus-visible:ring-ring-accent-soft/35 focus-visible:outline-none max-sm:min-w-full motion-reduce:transition-none",
        className,
      )}
    >
      View my Orders
      <ArrowRight size={14} />
    </Link>
  );
}
