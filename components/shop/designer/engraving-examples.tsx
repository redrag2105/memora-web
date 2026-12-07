"use client";

import { useState } from "react";
import Image from "next/image";
import { ChevronDown } from "lucide-react";
import type { EngravingExampleKind, EngravingExamples as ExampleSet } from "@/lib/engraving-examples";

type ExampleState = { status: "loading" | "error" } | { status: "ready"; examples: ExampleSet };

export function EngravingExamples({ kind }: { kind: EngravingExampleKind }) {
  const [state, setState] = useState<ExampleState>();
  const title = kind === "soundwave" ? "SoundWave style examples" : "Fingerprint frame examples";

  async function loadExamples() {
    setState({ status: "loading" });
    try {
      const response = await fetch(`/api/engraving-examples/${kind}`);
      if (!response.ok) throw new Error("Engraving examples unavailable");
      setState({ status: "ready", examples: await response.json() as ExampleSet });
    } catch {
      setState({ status: "error" });
    }
  }

  return (
    <details
      className="group rounded-2xl border border-ring-accent/35 bg-white/50 px-4 sm:px-5"
      onToggle={(event) => {
        if (event.currentTarget.open && !state) void loadExamples();
      }}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-md py-3.5 text-sm font-medium text-ring-primary marker:hidden focus-visible:outline-2 focus-visible:outline-ring-primary [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 wrap-anywhere">{title}</span>
        <ChevronDown size={16} aria-hidden className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="pb-4">
        {state?.status === "loading" && <p role="status" className="text-sm text-shop-muted">Loading examples…</p>}
        {state?.status === "error" && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className="text-shop-muted">Examples are temporarily unavailable.</p>
            <button type="button" onClick={() => void loadExamples()} className="cursor-pointer font-medium underline underline-offset-4">
              Try again
            </button>
          </div>
        )}
        {state?.status === "ready" && (
          <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-3">
            {state.examples.options.map(({ code, name, description, sampleSvg }) => (
              <li key={code} className="min-w-0 rounded-xl border border-ring-primary/10 bg-white/70 p-3">
                <Image
                  unoptimized
                  src={`data:image/svg+xml,${encodeURIComponent(sampleSvg)}`}
                  alt=""
                  width={160}
                  height={64}
                  className="mb-2 h-12 w-full object-contain"
                />
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <p lang="vi" className="min-w-0 wrap-anywhere text-sm font-medium text-ring-primary">{name}</p>
                  {code === state.examples.defaultCode && <span className="text-xs text-shop-muted">Default</span>}
                </div>
                <p lang="vi" className="mt-1 wrap-anywhere text-xs leading-relaxed text-shop-muted">{description}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}
