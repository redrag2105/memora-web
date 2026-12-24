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

export function PreviewModeSwitcher({ value, onSelect, onWarm, disabled, description }: {
  value: PreviewMode; onSelect: (mode: PreviewMode) => void;
  onWarm?: (mode: PreviewMode) => void;
  disabled?: (mode: PreviewMode) => boolean; description?: string;
}) {
  return <div className={styles.modes} data-preview-mode={value} role="group" aria-label="Preview modes" aria-describedby={description}
    onKeyDown={(event) => {
      const direction = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (!direction) return;
      const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
      const current = buttons.indexOf(event.target as HTMLButtonElement);
      if (current < 0) return;
      event.preventDefault();
      buttons[(current + direction + buttons.length) % buttons.length]?.focus();
    }}>
    {modes.map(({ id, label, Icon }) => <button key={id} type="button" aria-pressed={id === value}
      disabled={disabled?.(id)} onClick={() => onSelect(id)} onPointerEnter={() => onWarm?.(id)}
      onFocus={() => onWarm?.(id)}><Icon aria-hidden size={15} strokeWidth={1.6} />{label}</button>)}
  </div>;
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
