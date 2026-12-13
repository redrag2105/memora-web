import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabinet, CabinetExhibit, CabinetReserve } from "@/components/collection/collection-exhibition";
import { CabinetMotion, CatalogRetry } from "@/components/collection/exhibition-interaction";
import { AnthologyMotion } from "@/components/collection/anthology/anthology-motion";
import { CollectionChapter } from "@/components/collection/anthology/collection-chapter";
import { loadCabinetExhibitions, loadChapterImages } from "@/server/catalog/collection-exhibition";
import styles from "@/components/collection/collection-exhibition.module.css";

export const metadata: Metadata = {
  title: "Collections — Memora",
  description: "Discover the published jewelry collections from Memora.",
};

export default function CollectionPage() {
  return <Suspense fallback={<Cabinet loading><CabinetReserve /></Cabinet>}><PublishedAnthology /></Suspense>;
}

async function PublishedAnthology() {
  const entries = await loadCabinetExhibitions();
  const exhibits = entries.filter(({ collection }) => collection.state === "ready" && collection.matches.length);
  const partial = entries.some(({ collection }) =>
    (collection.state === "unavailable" && collection.reason !== "no-published-designs") ||
    (collection.state === "ready" && collection.uncheckedCount > 0));

  const state = partial ? exhibits.length ? "partial" : "unavailable" : exhibits.length ? "ready" : "empty";
  const chapters = await Promise.all(exhibits.map(async ({ chapter, collection, portrait }) => ({
    chapter,
    images: await loadChapterImages(chapter.id, collection.state === "ready" ? collection.matches : [], portrait),
  })));

  return <AnthologyMotion><Cabinet lastChapter={chapters.at(-1)?.chapter.id}
    chapters={chapters.length > 0 && chapters.map(({ chapter, images }) =>
    <CollectionChapter key={chapter.id} id={chapter.id} name={chapter.title} images={images} />
  )}>
    <div data-loaded-region="cabinet-exhibits" data-cabinet-state={state}>
      {exhibits.length > 0 && <CabinetMotion count={exhibits.length}>
        {exhibits.map(({ chapter, portrait }, index) => <CabinetExhibit key={chapter.id} id={chapter.id}
          name={chapter.title} portrait={portrait} priority={index === 0} />)}
      </CabinetMotion>}
      {(partial || !exhibits.length) && <div className={styles.notice} data-cabinet-notice data-empty={!exhibits.length || undefined}>
        <p role={partial ? "status" : undefined}>{partial
          ? exhibits.length ? "Some collections could not be checked." : "Collection availability is temporarily unavailable."
          : "There are no published collections to explore right now."}</p>
        {partial && <CatalogRetry />}
      </div>}
    </div>
  </Cabinet></AnthologyMotion>;
}
