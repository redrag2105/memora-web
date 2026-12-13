"use client";

import { useState } from "react";
import { LocalImage } from "@/components/ui/local-image";
import type { ChapterImage } from "@/server/catalog/collection-exhibition";
import styles from "./anthology.module.css";

export function ChapterArtwork({ image, primary }: { image: ChapterImage; primary: boolean }) {
  const [failed, setFailed] = useState<string[]>([]);
  const src = [image.src, image.fallback].find((candidate) => candidate && !failed.includes(candidate));
  return <div className={styles.artwork} data-anthology-artwork data-isolated={image.isolated || src === image.fallback || undefined}>
    {src ? <LocalImage src={src} alt={image.alt} fill
      sizes={primary ? "(max-width: 767px) 92vw, 50vw" : "(max-width: 767px) 46vw, 25vw"}
      onError={() => setFailed((previous) => [...previous, src])} />
      : <span className={styles.imageUnavailable}>Image unavailable</span>}
  </div>;
}
