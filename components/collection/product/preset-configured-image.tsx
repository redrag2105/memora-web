"use client";

import Image from "next/image";
import { Suspense, use } from "react";
import { useRenderedRingImage } from "@/components/cart/use-rendered-ring-image";
import type { GemstonePreview } from "@/lib/catalog/gemstone-preview";
import type { StudioRing } from "@/lib/catalog/studio-retail";
import styles from "./preset-product.module.css";

export type PresetModel = Pick<StudioRing, "modelUrl" | "gemstoneAnchorMetadata">;

export function usePresetConfiguredImage(asset: PresetModel | undefined, color: string, gemstones: GemstonePreview[]) {
  const modelUrl = asset?.modelUrl;
  return useRenderedRingImage(modelUrl ? {
    key: JSON.stringify(["product-preview", modelUrl, color, gemstones, asset.gemstoneAnchorMetadata]),
    modelUrl, metalColor: color, gemstones, anchors: asset.gemstoneAnchorMetadata, allowUnmappedStones: true,
  } : undefined, 768);
}

type Props = { name: string; model: Promise<PresetModel | undefined>; color: string; gemstones: GemstonePreview[]; catalogPhoto?: string };

function DetailImage({ name, model, color, gemstones, catalogPhoto }: Props) {
  const still = usePresetConfiguredImage(use(model), color, gemstones);
  const photo = still.url ?? (still.loading ? undefined : catalogPhoto);
  if (!photo) return <p role="status" className={styles.mediaNotice}>{still.loading ? "Updating ring preview…" : "Ring preview unavailable."}</p>;
  const caption = still.url ? (gemstones.length ? "Configured preview · model-supported settings" : "Configured preview") : "Catalog detail";
  return <>
    <Image key={photo} src={photo} alt={`${name} · ${caption}`} fill sizes="(min-width: 960px) 42vw, 100vw"
      unoptimized={Boolean(still.url)} onError={still.url ? still.onError : undefined} className={still.url ? styles.configuredPhoto : undefined} />
    <span className={styles.modelCaption}>{caption}</span>
  </>;
}

export function PresetConfiguredDetailImage(props: Props) {
  return <div className={styles.detailImage}>
    <Suspense fallback={<p role="status" className={styles.mediaNotice}>Loading ring preview…</p>}><DetailImage {...props} /></Suspense>
  </div>;
}
