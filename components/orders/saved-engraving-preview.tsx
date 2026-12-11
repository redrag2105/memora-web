"use client";

import { useEffect, useState } from "react";
import type { z } from "zod";
import type { designPreview } from "@/lib/account-design-review";
import { Skeleton } from "@/components/ui/skeleton";

export function SavedEngravingPreview({ asset, dirty, pending, compact }: {
  asset?: z.output<typeof designPreview>; dirty?: boolean; pending?: boolean; compact?: boolean;
}) {
  const [loaded, setLoaded] = useState<string>();
  const [unavailable, setUnavailable] = useState<string>();
  useEffect(() => {
    if (!asset) return;
    const timer = window.setTimeout(() => setUnavailable(asset.svgUrl), (asset.expiresInSeconds - 1) * 1000);
    return () => window.clearTimeout(timer);
  }, [asset]);
  const current = asset && asset.svgUrl !== unavailable && !dirty;
  return <figure className={`m-0 grid min-w-0 content-center gap-3 bg-ring-background-warm ${compact
    ? "min-h-24 rounded-lg border border-customer-border/35 px-4 py-3"
    : "min-h-60 border-y border-customer-border/35 px-5 py-6 lg:min-h-[27rem]"}`}>
    {current ? <>
      {loaded !== asset.svgUrl && <Skeleton className="mx-auto h-16 w-full max-w-72" />}
      {/* Signed engraving is loaded directly, outside the shared image cache. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={asset.svgUrl} src={asset.svgUrl} referrerPolicy="no-referrer" alt="Saved engraving artwork"
        className={`mx-auto w-full max-w-lg object-contain motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-180 ${compact ? "max-h-24" : "max-h-72"}`}
        onLoad={() => setLoaded(asset.svgUrl)} onError={() => setUnavailable(asset.svgUrl)} />
      <figcaption className="text-center text-sm text-customer-muted">Saved engraving</figcaption>
    </> : <p role="status" className="mx-auto max-w-xs text-center text-sm leading-relaxed text-customer-muted">
      {pending ? "Checking the saved engraving…" : dirty ? "Save your changes to see the updated engraving." : "The saved engraving preview is unavailable."}
    </p>}
  </figure>;
}
