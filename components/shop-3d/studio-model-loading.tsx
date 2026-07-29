"use client";

import { useProgress } from "@react-three/drei";
import { useEffect, useRef, useState } from "react";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

type StudioModelLoadingProps = {
  /** Cover the whole viewport (collection product detail). */
  fullscreen?: boolean;
  /** Show before R3F progress starts (e.g. dynamic chunk load). */
  forceShow?: boolean;
};

/**
 * Minimal loading label for Ring Studio / collection detail.
 * Dismisses after the first asset batch so Environment/HDR does not flash again.
 */
export function StudioModelLoading({
  fullscreen = false,
  forceShow = false,
}: StudioModelLoadingProps) {
  const { active } = useProgress();
  const startedRef = useRef(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (active) {
      startedRef.current = true;
      return;
    }
    if (startedRef.current) setDismissed(true);
  }, [active]);

  const show = forceShow || (!dismissed && active);
  if (!show) return null;

  return (
    <div
      className={cn(
        "pointer-events-none flex items-center justify-center",
        fullscreen ? "fixed inset-0 z-60" : "absolute inset-0 z-30",
      )}
      aria-live="polite"
      aria-busy="true"
    >
      <p className={cn(tw.label, "text-shop-muted")}>Loading 3D preview…</p>
    </div>
  );
}
