import { ArrowUpRight } from "lucide-react";
import { anthologyCopy, collectionAnchor, collectionCopy } from "@/lib/catalog/collection-presentation";
import type { ChapterImage } from "@/server/catalog/collection-exhibition";
import { LocalImage } from "@/components/ui/local-image";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { ChapterArtwork } from "./chapter-artwork";
import styles from "./anthology.module.css";

const transitionArtwork: Record<string, string> = {
  aurelia: "silk-descent-soft",
  nocturne: "ocean-swell-soft",
  roseraie: "rose-drape-soft",
};

export function CollectionChapter({ id, name, images }: {
  id: string;
  name: string;
  images: ChapterImage[];
}) {
  const anchor = collectionAnchor(id);
  const copy = Object.hasOwn(anthologyCopy, id) ? anthologyCopy[id as keyof typeof anthologyCopy] : undefined;
  const tagline = collectionCopy(id);
  const fabric = transitionArtwork[anchor];
  return <section id={anchor} tabIndex={-1} className={styles.chapter} data-anthology-chapter={anchor}
    aria-labelledby={`${anchor}-title`}>
    {fabric && <div className={styles.fabric} data-anthology-fabric aria-hidden="true">
      <div className={styles.fabricArtwork} data-fabric-artwork>
        <LocalImage src={`/showcase/anthology/${fabric}.webp`} alt="" fill sizes="108vw" fetchPriority="low" />
      </div>
    </div>}
    <div className={styles.composition} data-no-art={!images.length || undefined}>
      <header className={styles.heading}>
        <h2 id={`${anchor}-title`}>{name}.</h2>
        {tagline && <p>{tagline.line}</p>}
      </header>
      {images.length > 0 && <div className={styles.gallery} data-chapter-gallery data-count={images.length}>
        {images.map((image, index) => <figure className={styles.frame} key={image.src}
          data-anthology-frame={index === 0 ? "primary" : "support"}>
          <ChapterArtwork image={image} primary={index === 0} />
        </figure>)}
      </div>}
      <div className={styles.information}>
        {copy && <>
          <p>{copy.description}</p>
          <dl>
            <div><dt>Made for</dt><dd>{copy.preference}</dd></div>
            <div><dt>Occasions</dt><dd>{copy.occasions}</dd></div>
          </dl>
        </>}
        <StorefrontLink href={`/collection/${id}`} prefetch={false} className={styles.explore}>
          Explore {name} <ArrowUpRight aria-hidden="true" />
        </StorefrontLink>
      </div>
    </div>
  </section>;
}
