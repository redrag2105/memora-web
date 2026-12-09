"use client";

import { useEffect, useId, useState } from "react";
import type { z } from "zod";
import type { memoryMediaItemsSchema } from "@/lib/memory-media";
import { buttonVariants } from "@/components/ui/button";

export function MemoryMedia({ items, expiresAt, cardId }: {
  items: z.infer<typeof memoryMediaItemsSchema>; expiresAt: number; cardId?: string;
}) {
  const heading = useId();
  const [active, setActive] = useState<string>();
  const [error, setError] = useState<string>();
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => { setActive(undefined); setExpired(true); }, Math.max(0, expiresAt - Date.now()));
    const conceal = () => { if (document.hidden) setActive(undefined); };
    document.addEventListener("visibilitychange", conceal);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", conceal);
    };
  }, [expiresAt]);

  const errorMessage = (id: string) => { setActive(undefined); setError(id); };
  return <section aria-labelledby={heading} className="mt-4 min-w-0 rounded-2xl border border-ring-primary/12 bg-white/60 p-4">
    <h3 id={heading} className="font-serif text-2xl">Audio and video</h3>
    {expired && <p role="status" className="mt-2 text-sm">This view expired. Open the memory again to play its media.</p>}
    <ul className="mt-2 divide-y divide-ring-primary/12">
      {items.map(({ id, title, kind }) => {
        const label = title ?? (kind === "AUDIO" ? "Audio recording" : "Video");
        const path = cardId ? "/api/account/memory/notes" : "/api/memory/invitation";
        const src = `${path}?${new URLSearchParams({ media: id, ...(cardId && { card: cardId }) })}`;
        return <li key={id} className="min-w-0 space-y-2 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 font-medium wrap-anywhere">{label}</p>
            <button type="button" className={buttonVariants({ variant: "customer-tertiary", size: "customer" })}
              disabled={expired} aria-label={`${active === id ? "Close" : "Open"} ${label}`} onClick={() => {
                setError(undefined);
                setActive(active === id ? undefined : id);
              }}>{active === id ? "Close player" : "Open player"}</button>
          </div>
          {active === id && (kind === "AUDIO"
            ? <audio className="min-w-0 w-full" controls preload="metadata" src={src} aria-label={label} onError={() => errorMessage(id)} />
            : <video className="mx-auto block max-h-[65dvh] w-full rounded-lg bg-black object-contain" controls playsInline
                preload="metadata" src={src} aria-label={label} onError={() => errorMessage(id)} />)}
          {error === id && <p role="alert" className="text-sm text-red-800">Playback is unavailable. Reopen the player or refresh this memory.</p>}
        </li>;
      })}
    </ul>
  </section>;
}
