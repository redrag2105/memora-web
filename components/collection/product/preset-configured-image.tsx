"use client";

import Image from "next/image";
import { Suspense, use, useEffect, useRef, useState } from "react";
import { useRenderedRingImage } from "@/components/cart/use-rendered-ring-image";
import type { GemstonePreview } from "@/lib/catalog/gemstone-preview";
import type { StudioRing } from "@/lib/catalog/studio-retail";
import styles from "./preset-product.module.css";

export type PresetModel = Pick<StudioRing, "modelUrl" | "gemstoneAnchorMetadata" | "engravingAnchor" | "mappingVersion">;

export function usePresetConfiguredImage(asset: PresetModel | undefined, color: string, gemstones: GemstonePreview[], delay = 0, azimuth = 0,
  schedule?: { enabled: boolean; idle: boolean }) {
  const modelUrl = asset?.modelUrl;
  return useRenderedRingImage(modelUrl ? {
    key: JSON.stringify(["product-preview", modelUrl, color, gemstones, asset.gemstoneAnchorMetadata, ...(azimuth ? [azimuth] : [])]),
    modelUrl, metalColor: color, gemstones, anchors: asset.gemstoneAnchorMetadata, allowUnmappedStones: true, azimuth,
  } : undefined, 768, delay, {
    retainWithin: modelUrl && JSON.stringify([modelUrl, azimuth, asset?.mappingVersion, asset?.gemstoneAnchorMetadata]),
    ...schedule,
  });
}

type Props = { name: string; model: Promise<PresetModel | undefined>; color: string; gemstones: GemstonePreview[]; catalogPhoto?: string };

function DetailImage({ name, model, color, gemstones, catalogPhoto }: Props) {
  const still = usePresetConfiguredImage(use(model), color, gemstones, 180, 0, { enabled: true, idle: true });
  const photo = still.url ?? catalogPhoto;
  if (!photo) return <p role="status" className={styles.mediaNotice}>{still.loading ? "Updating ring preview…" : "Ring preview unavailable."}</p>;
  const caption = still.previous ? "Previous preview" : still.url ? (gemstones.length ? "Configured preview · model-supported settings" : "Configured preview") : "Catalog detail";
  return <>
    <Image key={photo} src={photo} alt={`${name} · ${caption}`} fill sizes="(min-width: 960px) 42vw, 100vw"
      unoptimized={Boolean(still.url)} onError={still.url ? still.onError : undefined} className={still.url ? styles.configuredPhoto : undefined} />
    <span className={styles.modelCaption}>{caption}</span>
  </>;
}

export function PresetConfiguredDetailImage(props: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const [nearby, setNearby] = useState(false);
  useEffect(() => {
    if (!frame.current) return;
    const observer = new IntersectionObserver(([entry]) => setNearby(entry.isIntersecting), { rootMargin: "240px" });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);
  const placeholder = props.catalogPhoto && <Image src={props.catalogPhoto} alt={`${props.name} · Catalog detail`}
    fill sizes="(min-width: 960px) 42vw, 100vw" />;
  return <div className={styles.detailImage} ref={frame}>
    {nearby ? <Suspense fallback={placeholder}><DetailImage {...props} /></Suspense> : placeholder}
  </div>;
}
