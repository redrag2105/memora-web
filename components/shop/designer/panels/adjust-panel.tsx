"use client";

import type { RingDesign } from "@/components/shop-3d/ring-studio-config";
import { SliderRow } from "./slider-row";

export function AdjustPanel({
  transform,
  onChange,
}: {
  transform: RingDesign["transform"];
  onChange: (key: "orbit" | "scale" | "rotate", value: number) => void;
}) {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-ring-accent/40 bg-white/50 px-6 py-6">
      <SliderRow
        label="Orbit"
        valueLabel={`${Math.round(transform.orbit)} deg`}
        min={0}
        max={360}
        step={1}
        value={transform.orbit}
        onChange={(v) => onChange("orbit", v)}
      />
      <SliderRow
        label="Scale"
        valueLabel={`${Math.round(transform.scale * 100)}%`}
        min={0.5}
        max={1.5}
        step={0.01}
        value={transform.scale}
        onChange={(v) => onChange("scale", v)}
      />
      <SliderRow
        label="Rotate"
        valueLabel={`${Math.round(transform.rotate)} deg`}
        min={-180}
        max={180}
        step={1}
        value={transform.rotate}
        onChange={(v) => onChange("rotate", v)}
        className="mb-0"
      />
    </div>
  );
}
