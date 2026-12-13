import { ArrowDown, ArrowUpRight } from "lucide-react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { loadPublishedShowroom } from "@/server/catalog/published-showroom";
import { ShowroomExhibition, ShowroomMotion } from "./showroom-enhancements";
import styles from "./showroom.module.css";

function GallerySurface({ unavailable }: { unavailable: boolean }) {
  return (
    <div className={styles.closedGallery} data-showroom-state={unavailable ? "unavailable" : "empty"}
      role="status">
      <p>{unavailable ? "The gallery is temporarily unavailable."
        : "There are no published designs in the gallery yet."}</p>
    </div>
  );
}

export async function CollectionShowroom() {
  const { exhibitions, unavailable } = await loadPublishedShowroom();
  return (
    <section id="showroom" className={styles.showroom} aria-labelledby="showroom-title">
      <div className={styles.space}>
        <header className={styles.heading}>
          <h2 id="showroom-title">Find your <em>form.</em></h2>
          <p>Different forms. One that feels entirely yours.</p>
        </header>
        {exhibitions.length ? <>
          <div className={styles.gallery} data-showroom-gallery data-count={exhibitions.length}>
            {exhibitions.map((exhibition, index) => <ShowroomExhibition key={exhibition.href}
              exhibition={exhibition} featured={index === 0} />)}
            <ShowroomMotion />
          </div>
          {unavailable && <p className={styles.availability} role="status">Some collections are temporarily unavailable.</p>}
        </> : <GallerySurface unavailable={unavailable} />}
        <footer className={styles.closing}>
          <StorefrontLink href="/collection" className={styles.explore}>
            Explore all collections <ArrowUpRight size={20} aria-hidden />
          </StorefrontLink>
          <a href="#atelier" className={styles.atelierLink}>Digital Atelier <ArrowDown size={17} aria-hidden /></a>
        </footer>
      </div>
    </section>
  );
}
