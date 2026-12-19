import { ArrowDown, ArrowLeft, ArrowUpRight, PencilLine } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { collectionAnchor, collectionCopy } from "@/lib/catalog/collection-presentation";
import { SiteFooter } from "@/components/ui/site-footer";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { DesignFromScratchLink } from "@/components/ui/design-from-scratch-link";
import { buttonVariants } from "@/components/ui/button";
import { ActionMedallion } from "@/components/ui/action-medallion";
import { LunarOfferNote } from "@/components/ui/lunar-campaign";
import type { ExhibitionPortrait } from "@/server/catalog/collection-exhibition";
import { ExhibitImage } from "./exhibition-image";
import { CollectionFooter } from "./collection-footer";
import type { CollectionChapter } from "./collection-data";
import styles from "./collection-exhibition.module.css";

export function Cabinet({ children, chapters, loading = false }: {
  children: ReactNode; chapters?: ReactNode; loading?: boolean;
}) {
  return <main className={styles.page} data-collection-cabinet={loading ? undefined : ""} data-route-loading={loading ? "Collection" : undefined}>
    <div className={styles.room} data-cabinet-room>
      <div className={styles.container}>
        <header className={styles.intro}>
          <h1>The collections.</h1>
          <p>Find the form that feels like you.</p>
          {!loading && <LunarOfferNote placement="collection" />}
        </header>
        {children}
        {!loading && <aside aria-labelledby="cabinet-atelier-title" className={styles.atelierInvitation}>
          <div>
            <h2 id="cabinet-atelier-title">Something entirely yours.</h2>
            <p>Begin with your imagination, not an existing design.</p>
          </div>
          <DesignFromScratchLink className={buttonVariants({ variant: "sculptural-creative", size: "sculptural" })}>
            Design an original ring <ActionMedallion tone="champagne" icon={PencilLine} />
          </DesignFromScratchLink>
        </aside>}
      </div>
    </div>
    {chapters}
    {!loading && <>
      {chapters && <section aria-labelledby="collection-atelier-title" className="bg-(--luminous-porcelain) px-(--luminous-gutter) py-14 text-center text-(--luminous-ocean) sm:py-20">
        <h2 id="collection-atelier-title" className="text-4xl italic [font-family:var(--luminous-emphasis)] sm:text-5xl">Imagine something different.</h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-(--luminous-muted)">If you haven’t found the ring you imagined, start with an idea of your own.</p>
        <DesignFromScratchLink className={buttonVariants({ variant: "sculptural-creative", size: "sculptural", className: "mt-5" })}>Design an original ring <ActionMedallion tone="champagne" icon={PencilLine} /></DesignFromScratchLink>
      </section>}
      <CollectionFooter curveFill="var(--luminous-porcelain)" />
    </>}
  </main>;
}

export function CabinetReserve() {
  return <div className={styles.cabinetReserve} data-loading-region="cabinet-exhibits" role="status">
    <span className={styles.loadingMark} aria-hidden="true" />
    <span>Checking published collections…</span>
  </div>;
}

export function CabinetExhibit({ id, name, portrait, priority }: {
  id: string; name: string; portrait?: ExhibitionPortrait; priority: boolean;
}) {
  return <li className={styles.exhibit} data-chapter={id} data-no-portrait={portrait ? undefined : ""}>
    <a id={`cabinet-anchor-${id}`} href={`#${collectionAnchor(id)}`} className={styles.exhibitLink}
      aria-labelledby={`cabinet-${id}-name`}>
      <ExhibitStage portrait={portrait} priority={priority} cabinet />
      <div className={styles.label}>
        <span id={`cabinet-${id}-name`}>{name}</span>
        <ArrowDown aria-hidden="true" />
      </div>
    </a>
  </li>;
}

function ExhibitStage({ portrait, priority, cabinet = false }: {
  portrait?: ExhibitionPortrait; priority?: boolean; cabinet?: boolean;
}) {
  if (!portrait) return <div className={styles.blankStage} aria-hidden="true" />;
  return <ExhibitImage portrait={portrait} priority={priority} cabinet={cabinet}
    sizes={cabinet ? "(max-width: 767px) 74vw, (max-width: 1024px) 26vw, 320px" :
      "(max-width: 767px) 70vw, 420px"} />;
}

export function Salon({ chapter, portrait, pieces, related, loading = false }: {
  chapter?: CollectionChapter;
  portrait?: ReactNode;
  pieces: ReactNode;
  related?: ReactNode;
  loading?: boolean;
}) {
  return <main className={styles.page} data-collection-salon={loading ? undefined : ""} data-route-loading={loading ? "Collection details" : undefined}>
    <div className={`${styles.container} ${styles.salon}`}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <StorefrontLink href="/collection" prefetch={false}><ArrowLeft aria-hidden="true" /> Collections</StorefrontLink>
        {chapter && <><span aria-hidden="true">/</span><span aria-current="page">{chapter.title}</span></>}
      </nav>
      <header className={styles.masthead} data-chapter={chapter?.id}>
        <div className={styles.salonCopy}>
          {chapter ? <>
            <h1>{chapter.title}.</h1>
            <p>{collectionCopy(chapter.id)?.portrait}</p>
            {!loading && <LunarOfferNote placement="collection" />}
            {!loading && chapter.id !== "lavender" && <StorefrontLink href="#pieces" className={styles.action}>
              Explore designs <ArrowDown aria-hidden="true" />
            </StorefrontLink>}
          </> : <div className={styles.headingReserve} aria-hidden="true" />}
        </div>
        <Suspense fallback={<SalonPortraitReserve />}>{portrait ?? <SalonPortraitReserve />}</Suspense>
      </header>
      <section id="pieces" tabIndex={-1} className={styles.pieces} aria-labelledby="pieces-title">
        <h2 id="pieces-title">Published designs</h2>
        {pieces}
      </section>
      {related}
    </div>
    {!loading && <SiteFooter curveFill="var(--luminous-porcelain)" ambientGlow={false} animate={false} luminous />}
  </main>;
}

export function SalonPortrait({ portrait }: { portrait?: ExhibitionPortrait }) {
  return <div className={styles.portrait} data-loaded-region="salon-portrait">
    <ExhibitStage portrait={portrait} priority />
  </div>;
}

function SalonPortraitReserve() {
  return <div className={styles.portrait} data-loading-region="salon-portrait" aria-hidden="true" />;
}

export function DesignsReserve() {
  return <div data-loading-region="collection-pieces" role="status">
    <span className={styles.srOnly}>Checking published designs…</span>
    <div className={styles.designGrid} aria-hidden="true">
      {[0, 1, 2].map((slot) => <div className={styles.designReserve} key={slot} />)}
    </div>
  </div>;
}

export function DesignTile({ chapterId, id, name, media }: {
  chapterId: string; id: string; name: string; media: ReactNode;
}) {
  return <li>
    <StorefrontLink href={`/collection/${chapterId}/${id}`} prefetch={false} className={styles.designLink}
      aria-labelledby={`design-${id}`}>
      {media}
      <div className={styles.designLabel}>
        <h3 id={`design-${id}`}>{name}</h3>
        <span className={styles.action}>View design <ArrowUpRight aria-hidden="true" /></span>
      </div>
    </StorefrontLink>
  </li>;
}

export function RelatedCollections({ collections }: { collections: Pick<CollectionChapter, "id" | "title">[] }) {
  if (!collections.length) return null;
  return <nav className={styles.related} aria-labelledby="related-collections">
    <h2 id="related-collections">Other collections</h2>
    <ul>{collections.map(({ id, title }) => <li key={id}>
      <StorefrontLink href={`/collection/${id}`} prefetch={false} className={styles.action}>
        {title} <ArrowUpRight aria-hidden="true" />
      </StorefrontLink>
    </li>)}</ul>
  </nav>;
}
