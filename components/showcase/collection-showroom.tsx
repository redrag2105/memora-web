"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import styles from "./luminous-home.module.css";

const collections = [
  { name: "Aurelia", href: "/collection/aurelia", image: "/showcase/aurelia-study.webp", detail: "Warm gold and the quiet texture of touch." },
  { name: "Nocturne", href: "/collection/nocturne", image: "/showcase/nocturne-study.webp", detail: "Cool-toned metal with sculptural lines." },
  { name: "Roseraie", href: "/collection/rose-memory", image: "/showcase/v2-roseraie.webp", detail: "Rose-gold tones and a softly lit finish." },
  { name: "Lumiere", href: "/collection/lavender", image: "/showcase/v2-lumiere.webp", detail: "Pale silver with a lavender reflection." },
] as const;

export function CollectionShowroom() {
  const [selection, setSelection] = useState({ active: 0, previous: 0 });
  const [pending, setPending] = useState<number>();
  const [error, setError] = useState(false);
  const revision = useRef(0);
  const active = collections[selection.active];
  const previous = collections[selection.previous];

  async function choose(next: number) {
    const request = ++revision.current;
    setError(false);
    if (next === selection.active) {
      setPending(undefined);
      return;
    }
    setPending(next);
    const image = new window.Image();
    image.src = collections[next].image;
    try {
      await image.decode();
      if (request === revision.current) {
        setSelection((current) => ({ active: next, previous: current.active }));
      }
    } catch {
      if (request === revision.current) setError(true);
    } finally {
      if (request === revision.current) setPending(undefined);
    }
  }

  return (
    <div className={styles.showroomLayout}>
      <div className={styles.showroomIndex} aria-label="Collection previews" role="group">
        {collections.map((collection, index) => (
          <button type="button" key={collection.href} aria-pressed={selection.active === index}
            onClick={() => void choose(index)} className={styles.indexOption}>
            {collection.name}
            <span aria-hidden="true">{index === pending ? "…" : <ArrowUpRight size={18} />}</span>
          </button>
        ))}
        <p role="status" className={styles.showroomStatus}>
          {pending !== undefined ? `Loading ${collections[pending].name}…` : error ? "That image couldn’t load. Select the collection to try again." : "Illustrative campaign imagery."}
        </p>
      </div>
      <figure className={styles.showroomFigure}>
        <div className={styles.collectionStage} data-collection-stage>
          {selection.active !== selection.previous && (
            <Image src={previous.image} alt="" fill unoptimized aria-hidden="true" />
          )}
          <Image key={active.href} className={selection.active !== selection.previous ? styles.collectionReveal : undefined}
            src={active.image} alt={`Illustrative ring for ${active.name}`} fill unoptimized />
        </div>
        <figcaption className={styles.collectionCaption}>
          <div><h3>{active.name}</h3><p>{active.detail}</p></div>
          <StorefrontLink href={active.href} className={styles.textLink}>Explore {active.name} <ArrowUpRight size={17} aria-hidden /></StorefrontLink>
        </figcaption>
      </figure>
    </div>
  );
}
