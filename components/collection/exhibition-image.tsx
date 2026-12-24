"use client";

import { useState } from "react";
import { LocalImage } from "@/components/ui/local-image";
import type { ExhibitionPortrait } from "@/server/catalog/collection-exhibition";
import styles from "./collection-exhibition.module.css";

export function ExhibitImage({ portrait, sizes, priority, cabinet }: {
  portrait: ExhibitionPortrait; sizes: string; priority?: boolean; cabinet?: boolean;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const render = portrait.kind === "render";
  const podiumSrc = cabinet ? portrait.cabinetSrc : portrait.salonSrc;
  const src = [podiumSrc, portrait.src]
    .find((candidate) => candidate && !failed.includes(candidate));
  if (!src) return <div className={styles.blankStage} aria-hidden="true" />;
  const hasPodium = src === podiumSrc;
  return <div className={styles.stage} data-render={render ? "" : undefined} data-podium={hasPodium ? "" : undefined}>
    {cabinet && render && !hasPodium && <div className={styles.plinth} aria-hidden="true" />}
    <div className={styles.objectArrival} data-exhibit-arrival>
      <div className={styles.object}>
        <LocalImage src={src} alt={portrait.alt} fill sizes={sizes}
          loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined}
          onError={() => setFailed((previous) => [...previous, src])} />
      </div>
    </div>
  </div>;
}

export function DesignImage({ image, fallback, render, alt = "" }: {
  image?: string; fallback?: string; render?: boolean; alt?: string;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const visible = [image, fallback].find((src) => src && !failed.includes(src));
  return <div className={styles.designImage} data-render={render && visible === image ? "" : undefined}>
    {visible ? <LocalImage src={visible} alt={visible === image ? alt : ""} fill
      sizes="(max-width: 379px) 90vw, (max-width: 767px) 46vw, 31vw"
      onError={() => setFailed((previous) => [...previous, visible])} />
      : <span>Image unavailable</span>}
  </div>;
}
