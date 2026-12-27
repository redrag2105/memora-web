"use client";

import { Box, Hand, Orbit, RotateCcw, UserRound, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./tooltip";
import styles from "./preview-tools.module.css";

export type PreviewMode = "3d" | "hand" | "model";
export type ZoomAction = "in" | "out" | "reset";
const modes = [
  { id: "3d", label: "3D View", Icon: Box },
  { id: "hand", label: "On Hand", Icon: Hand },
  { id: "model", label: "On Model", Icon: UserRound },
] as const;
const zoomActions = [
  { id: "out", label: "Zoom out", Icon: ZoomOut },
  { id: "in", label: "Zoom in", Icon: ZoomIn },
  { id: "reset", label: "Reset view", Icon: RotateCcw },
] as const;

function PreviewSegments<T extends string>({ options, value, label, previewMode, compact, vertical, onSelect, onWarm }: {
  options: readonly { id: T; label: string; Icon?: typeof Box }[]; value: T; label: string;
  previewMode?: PreviewMode; compact?: boolean; vertical?: boolean; onSelect: (mode: T) => void; onWarm?: (mode: T) => void;
}) {
  return <div className={styles.modes} data-preview-mode={previewMode} data-two-options={options.length === 2 || undefined}
    data-active-index={Math.max(0, options.findIndex(({ id }) => id === value))} data-compact={compact || undefined}
    data-vertical={vertical || undefined} role="group" aria-label={label}
    onKeyDown={(event) => {
      const direction = event.key === (vertical ? "ArrowDown" : "ArrowRight") ? 1
        : event.key === (vertical ? "ArrowUp" : "ArrowLeft") ? -1 : 0;
      if (!direction) return;
      const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button"));
      const current = buttons.indexOf(event.target as HTMLButtonElement);
      if (current < 0) return;
      event.preventDefault();
      buttons[(current + direction + buttons.length) % buttons.length]?.focus();
    }}>
    {options.map(({ id, label, Icon }) => <button key={id} type="button" aria-pressed={id === value}
      onClick={() => onSelect(id)} onPointerEnter={() => onWarm?.(id)}
      onFocus={() => onWarm?.(id)}>{Icon && <Icon aria-hidden size={15} strokeWidth={1.6} />}{label}</button>)}
  </div>;
}

export function PreviewModeSwitcher({ value, onSelect, onWarm, available, vertical }: {
  value: PreviewMode; onSelect: (mode: PreviewMode) => void;
  onWarm?: (mode: PreviewMode) => void; available: (mode: Exclude<PreviewMode, "3d">) => boolean; vertical?: boolean;
}) {
  const options = modes.filter(({ id }) => id === "3d" || available(id));
  if (options.length === 1) return null;
  const selected = options.some(({ id }) => id === value) ? value : "3d";
  return <PreviewSegments options={options} value={selected} previewMode={selected} vertical={vertical}
    label="Preview modes" onSelect={onSelect} onWarm={onWarm} />;
}

export function PlacementModeSwitcher({ rotating, moving, onChange }: {
  rotating: boolean; moving: boolean; onChange: (rotating: boolean) => void;
}) {
  return <PreviewSegments options={[{ id: "rotate", label: "Rotate" }, { id: "place", label: moving ? "Move stone" : "Place stone" }]}
    compact value={rotating ? "rotate" : "place"} label="Gemstone placement mode" onSelect={(mode) => onChange(mode === "rotate")} />;
}

export function PreviewZoomControls({ onAction, label = "Zoom controls", suffix, disabled, canZoomIn = true, canZoomOut = true }: {
  onAction: (action: ZoomAction) => void; label?: string; suffix?: string;
  disabled?: boolean; canZoomIn?: boolean; canZoomOut?: boolean;
}) {
  return <TooltipProvider delayDuration={350}><div className={styles.zoom} role="group" aria-label={label}>
    {zoomActions.map(({ id, label, Icon }) => {
      const text = suffix ? id === "reset" ? `Reset ${suffix} zoom` : `${label} ${suffix}` : label;
      return <Tooltip key={id}><TooltipTrigger asChild>
        <button type="button" aria-label={text}
          disabled={disabled || (id === "in" && !canZoomIn) || (id === "out" && !canZoomOut)}
          onClick={() => onAction(id)}><Icon size={17} strokeWidth={1.6} aria-hidden /></button>
      </TooltipTrigger><TooltipContent>{text}</TooltipContent></Tooltip>;
    })}
  </div></TooltipProvider>;
}

export function PreviewOrbitButton({ active, disabled, onClick }: { active: boolean; disabled: boolean; onClick: () => void }) {
  return <TooltipProvider delayDuration={350}><Tooltip><TooltipTrigger asChild>
    <button type="button" className={cn(styles.action, styles.orbit)} aria-label="Auto-rotate"
      aria-pressed={active} disabled={disabled} onClick={onClick}><Orbit size={17} strokeWidth={1.6} aria-hidden /></button>
  </TooltipTrigger><TooltipContent>Auto-rotate</TooltipContent></Tooltip></TooltipProvider>;
}

export const previewToolAction = styles.action;
