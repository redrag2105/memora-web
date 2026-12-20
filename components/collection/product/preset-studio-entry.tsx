import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { StorefrontLink } from "@/components/ui/storefront-link";
import styles from "./preset-product.module.css";

export function PresetStudioEntry({ id, href, artwork, pending, onNavigate }: {
  id: string; href: string; artwork?: string; pending: boolean; onNavigate: () => void;
}) {
  return <section className={styles.customPanel} aria-labelledby={id}>
    <div className={styles.customCopy}>
      <h2 id={id}>Preset Design</h2>
      <p>Refine this design beyond the available options.</p>
      <StorefrontLink prefetch={false} className={`${styles.customLink} ${styles.customAction}`} aria-disabled={pending || undefined} tabIndex={pending ? -1 : undefined}
        href={href} onClick={(event) => { if (pending) event.preventDefault(); else onNavigate(); }}>
        Make it truly yours <ArrowUpRight size={14} aria-hidden />
      </StorefrontLink>
    </div>
    {artwork && <div className={styles.customArt} data-tone={artwork.endsWith("-rg18k.webp") ? "rose-gold" : undefined}>
      <Image src={artwork} alt="" fill sizes="(min-width: 960px) 145px, 100px" />
    </div>}
  </section>;
}
