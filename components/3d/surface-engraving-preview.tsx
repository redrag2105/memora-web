"use client";

import { useEffect, useMemo, useState } from "react";
import { useThree } from "@react-three/fiber";
import { BufferGeometry, CanvasTexture, Float32BufferAttribute, TextureLoader, type Texture } from "three";
import { engravingPatchGrid, sampleEngravingPatch } from "@/lib/design-geometry/engraving-operations";
import { measureEngravingArtwork } from "@/lib/design-geometry/engraving-artwork";
import { effectiveEngravingDimensions } from "@/lib/design-geometry/placement-scale";
import { reanchorPlacement, type RingSurface } from "@/lib/design-geometry/ring-surface";
import type { SurfaceEngraving } from "@/lib/design-geometry/surface-placements";

function createPatch(surface: RingSurface, mark: SurfaceEngraving) {
  if (surface.status !== "ready") return;
  const anchor = reanchorPlacement(surface, mark);
  const dim = effectiveEngravingDimensions(mark, surface.physicalScale, surface.previewScale);
  if (!anchor || !dim) return;
  const positions: number[] = [], uv: number[] = [], faces: number[] = [];
  const { columns, rows } = engravingPatchGrid;
  const points = sampleEngravingPatch(surface, anchor, dim.width, dim.length);
  if (!points) return;
  for (let row = 0; row <= rows; row++) for (let column = 0; column <= columns; column++) {
    const u = column / columns, v = row / rows;
    const point = points[row * (columns + 1) + column];
    positions.push(...point.point.addScaledVector(point.normal, .00065).toArray());
    uv.push(u, v);
    if (row < rows && column < columns) {
      const i = row * (columns + 1) + column, next = i + columns + 1;
      faces.push(i, i + 1, next, i + 1, next + 1, next);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(faces);
  return geometry;
}

function textMask(text: string, font?: string) {
  const art = measureEngravingArtwork(text, font);
  if (!art) return;
  const { canvas, context, lines, fontSpec, x, y, lineAdvance } = art;
  context.fillStyle = "#000";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#fff";
  context.textBaseline = "alphabetic";
  context.font = fontSpec;
  lines.forEach((line, index) => context.fillText(line, x, y + index * lineAdvance));
  return new CanvasTexture(canvas);
}

export function SurfaceEngravingPreview({ surface, mark, text, selected, ghost, onSelect }: {
  surface: RingSurface; mark: SurfaceEngraving; text?: string; selected?: boolean; ghost?: boolean; onSelect?: (id: string) => void;
}) {
  const invalidate = useThree(({ invalidate }) => invalidate);
  const geometry = useMemo(() => createPatch(surface, mark), [surface, mark]);
  const [art, setArt] = useState<{ key: string; texture: Texture }>();
  const { service, fontId, artwork } = mark;
  const key = JSON.stringify([service, text, fontId, artwork.kind]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  useEffect(() => {
    if (artwork.kind !== "sample") return;
    let active = true;
    let texture: Texture | undefined;
    const show = (next: Texture) => {
      if (!active) { next.dispose(); return; }
      texture = next;
      setArt({ key, texture });
      invalidate();
    };
    if (service === "TEXT") {
      const frame = requestAnimationFrame(() => {
        const mask = text && textMask(text, fontId);
        if (mask) show(mask);
      });
      return () => { active = false; cancelAnimationFrame(frame); texture?.dispose(); };
    }
    const img = new TextureLoader().load(service === "FINGERPRINT" ? "/fingerprint/fingerprint_alpha.png" : "/soundwave/soundwave_alpha.png", show);
    return () => { active = false; img.dispose(); };
  }, [key, service, text, fontId, artwork.kind, invalidate]);
  if (!geometry || art?.key !== key) return null;
  return <mesh geometry={geometry} renderOrder={2} userData={ghost ? undefined : { surfacePlacementId: mark.id }} onClick={onSelect && ((event) => {
    if (event.delta > 5) return;
    event.stopPropagation();
    onSelect(mark.id);
  })}>
    <meshBasicMaterial color={ghost ? "#8f5f46" : selected ? "#4c2922" : "#382822"} alphaMap={art.texture}
      transparent opacity={ghost ? .62 : .88} depthWrite={false} polygonOffset polygonOffsetFactor={-1} />
  </mesh>;
}
