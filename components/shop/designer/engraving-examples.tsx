"use client";

import { useState } from "react";
import Image from "next/image";
import { AudioLines, ChevronDown, Fingerprint } from "lucide-react";
import type { EngravingExampleKind, EngravingExamples as ExampleSet } from "@/lib/engraving-examples";
import { cn } from "@/lib/utils";

type ExampleState = { status: "loading" | "error" } | { status: "ready"; examples: ExampleSet };
const englishExamples: Record<EngravingExampleKind, Record<string, [string, string]>> = {
  soundwave: {
    CLASSIC: ["Classic", "Rounded bars joined by a fine centerline."],
    HAIRLINE: ["Hairline", "Slender bars with an open center."],
    OSCILLOSCOPE: ["Continuous wave", "One unbroken line follows the peaks of the sound."],
  },
  fingerprint: {
    NATURAL: ["Natural", "An oval outline follows the shape of the fingerprint."],
    CIRCLE: ["Circle", "A circular crop suited to smaller engraving surfaces."],
    HEART: ["Heart", "A heart-shaped fingerprint crop."],
    SQUARE: ["Rounded square", "A square fingerprint crop with rounded corners."],
  },
};

export function EngravingExamples({ kind, editorial }: { kind: EngravingExampleKind; editorial?: boolean }) {
  const [state, setState] = useState<ExampleState>();
  const title = kind === "soundwave" ? "SoundWave style examples" : "Fingerprint frame examples";
  const ExampleIcon = kind === "soundwave" ? AudioLines : Fingerprint;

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
      className={cn("group", editorial ? "border-y border-ring-primary/15" : "rounded-2xl border border-ring-accent/35 bg-white/50 px-4 sm:px-5")}
      onToggle={(event) => {
        if (event.currentTarget.open && !state) void loadExamples();
      }}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-md py-3.5 text-sm font-medium text-ring-primary marker:hidden focus-visible:outline-2 focus-visible:outline-ring-primary [&::-webkit-details-marker]:hidden">
        {editorial && <ExampleIcon size={19} className="shrink-0" aria-hidden />}
        <span className="min-w-0 flex-1 wrap-anywhere">{title}</span>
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
            {state.examples.options.map(({ code, name, description, sampleSvg }) => {
              const translated = editorial && Object.hasOwn(englishExamples[kind], code) ? englishExamples[kind][code] : undefined;
              return (
                <li key={code} className={cn("min-w-0 p-3", editorial ? "bg-ring-primary/5" : "rounded-xl border border-ring-primary/10 bg-white/70")}>
                  <Image
                    unoptimized
                    src={`data:image/svg+xml,${encodeURIComponent(sampleSvg)}`}
                    alt=""
                    width={160}
                    height={64}
                    className="mb-2 h-12 w-full object-contain"
                  />
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <p lang={translated ? "en" : "vi"} className="min-w-0 wrap-anywhere text-sm font-medium text-ring-primary">{translated?.[0] ?? name}</p>
                    {!editorial && code === state.examples.defaultCode && <span className="text-xs text-shop-muted">Default</span>}
                  </div>
                  <p lang={translated ? "en" : "vi"} className="mt-1 wrap-anywhere text-xs leading-relaxed text-shop-muted">{translated?.[1] ?? description}</p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </details>
  );
}
