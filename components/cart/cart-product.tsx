"use client";

export function ringPhysicalDetails(material: string, size: number, gemstoneCount = 0) {
  return [material, `Size ${size}`, ...(gemstoneCount ? [`${gemstoneCount} gemstone${gemstoneCount === 1 ? "" : "s"}`] : [])];
}

export function RingMetadata({ physical, services }: { physical: string[]; services?: string[] }) {
  return <div className="space-y-1 text-xs leading-relaxed wrap-anywhere text-customer-muted sm:text-sm">
    <p>{physical.join(" · ")}</p>
    {Boolean(services?.length) && <p>{services?.join(" · ")}</p>}
  </div>;
}
