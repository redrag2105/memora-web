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

type Props = { name: string; model: Promise<PresetModel | undefined>; color: string; gemstones: GemstonePreview[]; catalogPhoto?: string; editorial?: boolean };

function DetailImage({ name, model, color, gemstones, catalogPhoto, nearby, sizes }: Props & { nearby: boolean; sizes: string }) {
  const still = usePresetConfiguredImage(use(model), color, gemstones, 180, 0, { enabled: nearby, idle: true });
  const photo = still.url ?? catalogPhoto;
  if (!photo) return <p role="status" className={styles.mediaNotice}>{still.loading ? "Updating ring preview…" : "Ring preview unavailable."}</p>;
  const caption = still.previous ? "Previous preview" : still.url ? (gemstones.length ? "Configured preview · model-supported settings" : "Configured preview") : "Catalog detail";
  return <>
    <Image key={photo} src={photo} alt={`${name} · ${caption}`} fill sizes={sizes}
      unoptimized={Boolean(still.url)} onError={still.url ? still.onError : undefined} className={still.url ? styles.configuredPhoto : undefined} />
    <span className={styles.modelCaption}>{caption}</span>
  </>;
}

export function PresetConfiguredDetailImage(props: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const [nearby, setNearby] = useState(false);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (!frame.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      setNearby(entry.isIntersecting);
      if (entry.isIntersecting) setStarted(true);
    }, { rootMargin: "240px" });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);
  const sizes = props.editorial
    ? "(min-width: 1570px) 600px, (min-width: 768px) 42vw, 100vw"
    : "(min-width: 960px) 42vw, 100vw";
  const placeholder = props.catalogPhoto && <>
    <Image src={props.catalogPhoto} alt={`${props.name} · Catalog detail`} fill sizes={sizes} />
    {props.editorial && <span className={styles.modelCaption}>Catalog detail</span>}
  </>;
  return <div className={styles.detailImage} ref={frame}>
    {(props.editorial ? started : nearby)
      ? <Suspense fallback={placeholder}><DetailImage {...props} nearby={nearby} sizes={sizes} /></Suspense>
      : placeholder}
  </div>;
}
