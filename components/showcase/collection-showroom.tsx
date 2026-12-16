import { ArrowDown, ArrowUpRight } from "lucide-react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { loadPublishedShowroom } from "@/server/catalog/published-showroom";
import { ShowroomExhibition, ShowroomJourney } from "./showroom-enhancements";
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
    <section id="showroom" className={styles.showroom} tabIndex={-1} aria-labelledby="showroom-title">
      <div className={styles.viewport}>
        <div className={styles.stage} data-showroom-stage>
          <div className={styles.space}>
            <header className={styles.heading}>
              <div>
                <h2 id="showroom-title">Find your <em>form.</em></h2>
                <p>Explore our ring designs, from classic signets to sculptural bands.</p>
              </div>
              <StorefrontLink href="/collection" className={styles.explore} data-showroom-primary>
                Explore all collections <ArrowUpRight size={18} aria-hidden />
              </StorefrontLink>
            </header>
            {exhibitions.length ? (
              <div className={styles.gallery} data-showroom-gallery data-count={exhibitions.length}>
                {exhibitions.map((exhibition, index) => <ShowroomExhibition key={exhibition.href}
                  exhibition={exhibition} index={index} />)}
                <ShowroomJourney />
              </div>
            ) : <GallerySurface unavailable={unavailable} />}
            <footer className={styles.closing}>
              {unavailable && exhibitions.length > 0 && <p role="status">Some collections are temporarily unavailable.</p>}
              <StorefrontLink href="#atelier" className={styles.atelierLink}>
                Try the Mini Studio <ArrowDown size={16} aria-hidden />
              </StorefrontLink>
            </footer>
          </div>
        </div>
      </div>
    </section>
  );
}
