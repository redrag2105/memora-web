"use client";

import { SlidersHorizontal } from "lucide-react";
import { Popover as RadixPopover } from "radix-ui";
import { useState } from "react";
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { previewToolAction } from "@/components/ui/preview-tools";
import type { StudioLightPreset } from "@/components/collection/public-ring-canvas";
import { studioSelection } from "./editorial/studio-controls";
import styles from "./original-preview-settings.module.css";

const appearances = [
  { id: "design", label: "Design" },
  { id: "original", label: "Original" },
  { id: "clay", label: "Clay" },
  { id: "YG18K", label: "Gold" },
  { id: "RG18K", label: "Rose gold" },
  { id: "SILVER_SAMPLE", label: "Silver" },
] as const;
const lighting = [
  { id: "studio", label: "Studio" },
  { id: "jewelry", label: "Jewelry" },
  { id: "daylight", label: "Soft daylight" },
] as const satisfies ReadonlyArray<{ id: StudioLightPreset; label: string }>;
const cameras = [{ id: "front", label: "Front" }, { id: "side", label: "Side" }, { id: "perspective", label: "Perspective" }] as const;

export type OriginalPreviewAppearance = (typeof appearances)[number]["id"];
export type OriginalCameraPreset = (typeof cameras)[number]["id"];

export function OriginalPreviewSettings({ appearance, light, ready, camera, setAppearance, setLight, setCamera, onReset }: {
  appearance: OriginalPreviewAppearance; light: StudioLightPreset; camera?: OriginalCameraPreset; ready: boolean;
  setAppearance: (value: OriginalPreviewAppearance) => void; setLight: (value: StudioLightPreset) => void;
  setCamera: (action: OriginalCameraPreset) => void; onReset: () => void;
}) {
  const [offset, setOffset] = useState(8);
  return <Popover onOpenChange={(open) => {
    if (open) setOffset(window.matchMedia("(max-width: 540px) and (min-height: 700px)").matches ? -80 : 8);
  }}>
    <PopoverTrigger asChild>
      <button type="button" className={previewToolAction} disabled={!ready} aria-label="Preview settings" title="Preview settings">
        <SlidersHorizontal size={17} strokeWidth={1.6} aria-hidden />
      </button>
    </PopoverTrigger>
    <PopoverContent side="top" align="start" alignOffset={-16} collisionPadding={{ top: 72, right: 14, bottom: 14, left: 14 }}
      sideOffset={offset} className={styles.sheet} aria-label="Preview settings">
      <div className={styles.heading}>
        <div>
          <PopoverTitle className={styles.title}>Atelier Lens</PopoverTitle>
          <PopoverDescription className={styles.note}>Preview only</PopoverDescription>
        </div>
        <RadixPopover.Close className={styles.done}>Done</RadixPopover.Close>
      </div>
      <fieldset><legend>Appearance</legend>
        <div className={styles.options}>{appearances.map(({ id, label }) => <button key={id} type="button"
          className={studioSelection} aria-pressed={appearance === id} onClick={() => setAppearance(id)}>{label}</button>)}</div>
      </fieldset>
      <fieldset><legend>Lighting</legend>
        <div className={styles.options}>{lighting.map(({ id, label }) => <button key={id} type="button"
          data-light={id} className={styles.light} aria-pressed={light === id} onClick={() => setLight(id)}>
          <span className={styles.lightSwatch} aria-hidden />{label}</button>)}</div>
      </fieldset>
      <fieldset><legend>Camera</legend>
        <div className={styles.options}>{cameras.map(({ id, label }) => <button key={id} type="button"
          className={studioSelection} aria-pressed={camera === id} onClick={() => setCamera(id)}>{label}</button>)}</div>
      </fieldset>
      <button type="button" className={styles.reset} onClick={onReset}>Reset preview settings</button>
    </PopoverContent>
  </Popover>;
}
