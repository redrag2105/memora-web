"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Copy, RotateCcw, Sparkles } from "lucide-react";
import {
  DEFAULT_RING_CONFIG,
  RING_ENGRAVING_OPTIONS,
  RING_FINISH_OPTIONS,
  RING_METAL_OPTIONS,
  RING_STONE_OPTIONS,
  RING_WIDTH_OPTIONS,
  buildDesignCode,
  type RingEngraving,
  type RingFinish,
  type RingStudioConfig,
  type RingWidth,
} from "@/components/shop-3d/ring-studio-config";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

const RingEditorCanvas = dynamic(
  () =>
    import("@/components/shop-3d/ring-editor-canvas").then(
      (mod) => mod.RingEditorCanvas,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[clamp(320px,52vw,480px)] w-full items-center justify-center bg-[color-mix(in_srgb,var(--color-ring-secondary)_88%,black)]">
        <span className={cn(tw.label, "text-shop-muted")}>
          Loading 3D preview…
        </span>
      </div>
    ),
  },
);

type RingStudioEditorProps = {
  productId: string;
  productName: string;
};

type OptionGroupProps = {
  label: string;
  value: string;
  options: { id: string; label: string }[];
  onChange: (value: string) => void;
};

function OptionGroup({ label, value, options, onChange }: OptionGroupProps) {
  return (
    <div className="flex flex-col gap-2">
      <span className="font-sans text-[10px] font-semibold tracking-[0.22em] text-shop-muted uppercase">
        {label}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={cn(
              "rounded-full border px-3.5 py-2 font-sans text-xs font-medium transition-colors",
              value === opt.id
                ? "border-transparent bg-linear-to-br from-ring-accent-soft to-ring-accent text-ring-secondary"
                : "border-ring-primary/12 bg-white text-shop-body hover:border-ring-accent/40",
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function RingStudioEditor({
  productId,
  productName,
}: RingStudioEditorProps) {
  const [config, setConfig] = useState<RingStudioConfig>(DEFAULT_RING_CONFIG);
  const [copied, setCopied] = useState(false);

  const designCode = useMemo(
    () => buildDesignCode(config, productId),
    [config, productId],
  );

  const update = <K extends keyof RingStudioConfig>(
    key: K,
    value: RingStudioConfig[K],
  ) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(designCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      id="ring-studio"
      className={cn(
        tw.sectionPadding,
        "border-y border-ring-accent/12 bg-linear-to-b from-ring-background via-ring-background-warm/70 to-ring-background px-6",
      )}
      aria-label="Ring Studio editor"
    >
      <div className={tw.container}>
        <header className="mb-12 text-center md:mb-16">
          <p className={cn(tw.label, "mb-4 text-shop-muted")}>Ring Studio</p>
          <h2 className={cn(tw.sectionTitle, "mb-4 text-ring-primary")}>
            Design your <span className={tw.titleAccent}>ring</span>
          </h2>
          <p className={cn("mx-auto max-w-2xl text-shop-body", tw.bodyLg)}>
            Customize metal, width, finish, and engraving in real time — then
            bring your design code to the atelier for biometric capture.
          </p>
          <div className={cn(tw.headLine, "mx-auto mt-6")} />
        </header>

        <div className="grid items-start gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
          <div>
            <div className="relative min-h-[clamp(320px,52vw,480px)] overflow-hidden rounded-[1.375rem] border border-ring-accent/22 bg-linear-to-br from-[color-mix(in_srgb,var(--color-ring-secondary)_92%,black)] to-[color-mix(in_srgb,var(--color-ring-primary)_75%,var(--color-ring-secondary))] shadow-[0_24px_64px_color-mix(in_srgb,var(--color-ring-secondary)_18%,transparent)]">
              <RingEditorCanvas config={config} />
              <div className="pointer-events-none absolute bottom-4 left-1/2 z-2 -translate-x-1/2 rounded-full border border-white/10 bg-ring-secondary/55 px-3.5 py-1.5 backdrop-blur-md">
                <span className={cn(tw.label, "text-shop-muted")}>
                  Drag to rotate
                </span>
              </div>
            </div>
            <p className="mt-4 text-center font-serif text-lg font-medium tracking-[-0.01em] text-shop-body">
              {productName}
            </p>
          </div>

          <div className="flex flex-col gap-5 rounded-[1.25rem] border border-ring-accent/16 bg-[color-mix(in_srgb,white_72%,var(--color-ring-background))] p-6 shadow-[0_12px_40px_color-mix(in_srgb,var(--color-ring-primary)_6%,transparent)] lg:sticky lg:top-24 lg:p-7">
            <div className="flex items-center gap-2 border-b border-ring-accent/14 pb-3">
              <Sparkles size={16} className="text-ring-accent" />
              <span className={cn(tw.label, "text-ring-accent")}>Customize</span>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-sans text-[10px] font-semibold tracking-[0.22em] text-shop-muted uppercase">
                Metal
              </span>
              <div className="flex gap-2">
                {RING_METAL_OPTIONS.map((metal) => (
                  <button
                    key={metal.id}
                    type="button"
                    title={metal.label}
                    onClick={() => update("metal", metal.id)}
                    className={cn(
                      "h-9 w-9 rounded-full border-2 shadow-md transition-transform",
                      config.metal === metal.id
                        ? "scale-110 border-ring-accent"
                        : "border-ring-primary/10",
                    )}
                    style={{ background: metal.hex }}
                    aria-label={metal.label}
                  />
                ))}
              </div>
              <span className="font-sans text-[13px] text-shop-body">
                {RING_METAL_OPTIONS.find((m) => m.id === config.metal)?.label}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-sans text-[10px] font-semibold tracking-[0.22em] text-shop-muted uppercase">
                Band width
              </span>
              <div className="flex flex-wrap gap-1.5">
                {RING_WIDTH_OPTIONS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => update("width", w as RingWidth)}
                    className={cn(
                      "rounded-full border px-3.5 py-2 font-sans text-xs font-medium transition-colors",
                      config.width === w
                        ? "border-transparent bg-linear-to-br from-ring-accent-soft to-ring-accent text-ring-secondary"
                        : "border-ring-primary/12 bg-white text-shop-body hover:border-ring-accent/40",
                    )}
                  >
                    {w} mm
                  </button>
                ))}
              </div>
            </div>

            <OptionGroup
              label="Finish"
              value={config.finish}
              options={RING_FINISH_OPTIONS}
              onChange={(v) => update("finish", v as RingFinish)}
            />

            <OptionGroup
              label="Engraving"
              value={config.engraving}
              options={RING_ENGRAVING_OPTIONS}
              onChange={(v) => update("engraving", v as RingEngraving)}
            />

            <div className="flex flex-col gap-2">
              <span className="font-sans text-[10px] font-semibold tracking-[0.22em] text-shop-muted uppercase">
                Accent stone
              </span>
              <div className="flex flex-wrap gap-1.5">
                {RING_STONE_OPTIONS.map((stone) => (
                  <button
                    key={stone.id}
                    type="button"
                    onClick={() => update("stone", stone.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 font-sans text-xs font-medium transition-colors",
                      config.stone === stone.id
                        ? "border-ring-accent/45 bg-ring-accent/10 text-shop-body"
                        : "border-ring-primary/12 bg-white text-shop-body",
                    )}
                  >
                    {stone.id !== "none" && (
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ background: stone.hex }}
                      />
                    )}
                    {stone.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-1 rounded-xl border border-ring-accent/18 bg-[color-mix(in_srgb,var(--color-ring-background-warm)_50%,white)] p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <span className={cn(tw.label, "text-shop-muted")}>
                  Design code
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfig(DEFAULT_RING_CONFIG)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ring-primary/10 bg-white text-shop-muted transition-colors hover:border-ring-accent/35 hover:text-ring-accent"
                    aria-label="Reset design"
                  >
                    <RotateCcw size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ring-primary/10 bg-white text-shop-muted transition-colors hover:border-ring-accent/35 hover:text-ring-accent"
                    aria-label="Copy design code"
                  >
                    <Copy size={15} />
                  </button>
                </div>
              </div>
              <code className="block font-mono text-[clamp(0.8rem,2.2vw,0.95rem)] font-medium tracking-[0.06em] break-all text-ring-primary">
                {designCode}
              </code>
              {copied && (
                <span className={cn(tw.bodySm, "mt-2 block text-ring-accent")}>
                  Copied to clipboard
                </span>
              )}
              <p className={cn(tw.bodySm, "mt-2.5 text-shop-muted")}>
                Present this code at the atelier to continue your O2O journey.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
