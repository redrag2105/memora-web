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

type Props = { name: string; model: Promise<PresetModel | undefined>; color: string; gemstones: GemstonePreview[]; catalogPhoto?: string;
  editorial?: boolean; allowConfigured?: boolean };

function CatalogDetail({ name, source, sizes, editorial }: { name: string; source: string; sizes: string; editorial?: boolean }) {
  const thumbnail = editorial && source.startsWith("/image/order-rings/");
  return <>
    <Image src={source} alt={`${name} · Catalog image`} fill sizes={sizes}
      unoptimized={thumbnail} className={thumbnail ? styles.catalogThumbnail : undefined} />
    {editorial && <span className={styles.modelCaption}>Catalog image</span>}
  </>;
}

function DetailImage({ name, model, color, gemstones, catalogPhoto, editorial, nearby, sizes }: Props & { nearby: boolean; sizes: string }) {
  const still = usePresetConfiguredImage(use(model), color, gemstones, 180, 0, { enabled: nearby, idle: true });
  if (!still.url) return catalogPhoto ? <CatalogDetail name={name} source={catalogPhoto} sizes={sizes} editorial={editorial} />
    : <p role="status" className={styles.mediaNotice}>{still.loading ? "Updating ring preview…" : "Ring preview unavailable."}</p>;
  const caption = still.previous ? "Previous configuration preview"
    : gemstones.length ? "Material and model-supported gemstones" : "Material preview";
  return <>
    <Image key={still.url} src={still.url} alt={`${name} · ${caption}`} fill sizes={sizes}
      unoptimized onError={still.onError} className={styles.configuredPhoto} />
    <span className={styles.modelCaption}>{caption}</span>
  </>;
}

export function PresetConfiguredDetailImage(props: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const [nearby, setNearby] = useState(false);
  const [started, setStarted] = useState(false);
  const allowConfigured = props.allowConfigured ?? true;
  useEffect(() => {
    if (!frame.current || !allowConfigured) return;
    const observer = new IntersectionObserver(([entry]) => {
      setNearby(entry.isIntersecting);
      if (entry.isIntersecting) setStarted(true);
    }, { rootMargin: "240px" });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, [allowConfigured]);
  const sizes = props.editorial
    ? "(min-width: 1552px) 560px, (min-width: 900px) 40vw, 96vw"
    : "(min-width: 960px) 42vw, 100vw";
  const placeholder = props.catalogPhoto ? <CatalogDetail name={props.name} source={props.catalogPhoto} sizes={sizes} editorial={props.editorial} />
    : props.editorial && <p className={styles.mediaNotice}>Ring preview unavailable.</p>;
  return <div className={styles.detailImage} ref={frame}>
    {allowConfigured && (props.editorial ? started : nearby)
      ? <Suspense fallback={placeholder}><DetailImage {...props} nearby={nearby} sizes={sizes} /></Suspense>
      : placeholder}
  </div>;
}
