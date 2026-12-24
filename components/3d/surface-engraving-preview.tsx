"use client";

import { useEffect, useMemo, useState } from "react";
import { useThree } from "@react-three/fiber";
import { BufferGeometry, CanvasTexture, Float32BufferAttribute, TextureLoader, type Texture } from "three";
import { engravingPatchGrid, sampleEngravingPatch } from "@/lib/design-geometry/engraving-operations";
import { measureEngravingArtwork } from "@/lib/design-geometry/engraving-artwork";
import { effectiveEngravingDimensions } from "@/lib/design-geometry/placement-scale";
import { reanchorPlacement, type RingSurface } from "@/lib/design-geometry/ring-surface";
import type { SurfaceEngraving } from "@/lib/design-geometry/surface-placements";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { studioSampleResponse, studioSampleUrl } from "@/lib/catalog/studio-engraving";
import { engravingWaveform, localWaveformArtwork, soundwavePreviewStyle, type RecordingEnvelope } from "@/lib/soundwave-audio";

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

function waveformMask(recording: RecordingEnvelope, style?: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 72;
  const context = canvas.getContext("2d");
  if (!context) return;
  const { outline, baseline, stroke } = engravingWaveform(recording, soundwavePreviewStyle(style));
  context.strokeStyle = "#fff";
  context.lineCap = "round";
  if (baseline) context.stroke(new Path2D(baseline));
  context.lineWidth = stroke;
  context.stroke(new Path2D(outline));
  return new CanvasTexture(canvas);
}

export function SurfaceEngravingPreview({ surface, mark, text, recording, selected, ghost, onSelect }: {
  surface: RingSurface; mark: SurfaceEngraving; text?: string; selected?: boolean; ghost?: boolean; onSelect?: (id: string) => void;
  recording?: RecordingEnvelope;
}) {
  const invalidate = useThree(({ invalidate }) => invalidate);
  const geometry = useMemo(() => createPatch(surface, mark), [surface, mark]);
  const [art, setArt] = useState<{ key: string; texture: Texture }>();
  const { service, fontId, styleId, artwork } = mark;
  const local = artwork.ref === localWaveformArtwork;
  const example = service === "FINGERPRINT" ? "fingerprint" : service === "SOUNDWAVE" ? "soundwave" : undefined;
  const samplePath = !local && artwork.kind === "sample" && example && styleId && studioSampleUrl(example, styleId)
    ? `/api/engraving-examples/${example}?sample=${encodeURIComponent(styleId)}` : undefined;
  const sample = useCatalogRequest(samplePath, undefined, 0, 15 * 60_000);
  const svg = studioSampleResponse.safeParse(sample.data).data?.sampleSvg;
  const key = JSON.stringify([service, text, fontId, artwork.kind, artwork.ref, styleId, svg]);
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
    if (service === "TEXT" || local) {
      const frame = requestAnimationFrame(() => {
        const mask = local ? recording && waveformMask(recording, styleId) : text && textMask(text, fontId);
        if (mask) show(mask);
      });
      return () => { active = false; cancelAnimationFrame(frame); texture?.dispose(); };
    }
    if (samplePath) {
      if (!svg) return;
      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 256;
        canvas.height = 128;
        const context = canvas.getContext("2d");
        if (!context) return;
        context.drawImage(image, 0, 0, 256, 128);
        context.globalCompositeOperation = "source-in";
        context.fillStyle = "#fff";
        context.fillRect(0, 0, 256, 128);
        show(new CanvasTexture(canvas));
      };
      image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
      return () => { active = false; image.onload = null; texture?.dispose(); };
    }
    const img = new TextureLoader().load(service === "FINGERPRINT" ? "/fingerprint/fingerprint_alpha.png" : "/soundwave/soundwave_alpha.png", show);
    return () => { active = false; img.dispose(); };
  }, [key, service, text, fontId, artwork.kind, invalidate, local, recording, styleId, samplePath, svg]);
  if (!geometry || art?.key !== key || local && !recording) return null;
  return <mesh geometry={geometry} renderOrder={2} userData={ghost ? undefined : { surfacePlacementId: mark.id }} onClick={onSelect && ((event) => {
    if (event.delta > 5) return;
    event.stopPropagation();
    onSelect(mark.id);
  })}>
    <meshBasicMaterial color={ghost ? "#8f5f46" : selected ? "#4c2922" : "#382822"} alphaMap={art.texture}
      transparent opacity={ghost ? .62 : .88} depthWrite={false} polygonOffset polygonOffsetFactor={-1} />
  </mesh>;
}
