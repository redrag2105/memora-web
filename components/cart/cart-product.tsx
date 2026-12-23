"use client";

import { cn } from "@/lib/utils";

export function ringPhysicalDetails(material: string, size: number, gemstoneCount = 0) {
  return [material, `Size ${size}`, ...(gemstoneCount ? [`${gemstoneCount} gemstone${gemstoneCount === 1 ? "" : "s"}`] : [])];
}

export function RingMetadata({ physical, services, className }: { physical: string[]; services?: string[]; className?: string }) {
  const details = physical.filter(Boolean).join(" · ");
  return <div className={cn("space-y-1 text-xs leading-relaxed wrap-anywhere text-customer-muted sm:text-sm", className)}>
    {details && <p>{details}</p>}
    {Boolean(services?.length) && <p>{services?.join(" · ")}</p>}
  </div>;
}
