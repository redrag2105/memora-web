"use client";

import { useProgress } from "@react-three/drei";
import { useState } from "react";
import { ModelPreviewSkeleton } from "./model-preview-skeleton";

type StudioModelLoadingProps = {
  /** Cover the whole viewport (collection product detail). */
  fullscreen?: boolean;
  /** Show before R3F progress starts (e.g. dynamic chunk load). */
  forceShow?: boolean;
};

/**
 * Shared preview placeholder for Ring Studio and collection details.
 * Dismisses after the first asset batch so Environment/HDR does not flash again.
 */
export function StudioModelLoading({
  fullscreen = false,
  forceShow = false,
}: StudioModelLoadingProps) {
  const { active } = useProgress();
  const [initialLoad, setInitialLoad] = useState({ active, done: false });
  if (initialLoad.active !== active && !initialLoad.done) {
    setInitialLoad({ active, done: !active });
  }
  const show = forceShow || (active && !initialLoad.done);
  if (!show) return null;

  return <ModelPreviewSkeleton className={fullscreen ? "fixed! z-60!" : undefined} />;
}
