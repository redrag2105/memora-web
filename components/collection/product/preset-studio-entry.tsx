import Image from "next/image";
import { StorefrontLink } from "@/components/ui/storefront-link";
import styles from "./preset-product.module.css";

export function PresetStudioEntry({ id, href, artwork, pending, onNavigate }: {
  id: string; href: string; artwork?: string; pending: boolean; onNavigate: () => void;
}) {
  return <section className={styles.customPanel} aria-labelledby={id}>
    <div className={styles.customCopy}>
      <h2 id={id}>Make it truly yours.</h2>
      <p>Choose your metal, fit and details, or explore a shape refinement in Studio.</p>
      <StorefrontLink prefetch={false} className={`${styles.customLink} ${styles.customAction}`} aria-disabled={pending || undefined} tabIndex={pending ? -1 : undefined}
        href={href} onClick={(event) => { if (pending) event.preventDefault(); else onNavigate(); }}>
        Customize this design
      </StorefrontLink>
    </div>
    {artwork && <div className={styles.customArt}>
      <Image src={artwork} alt="" fill sizes="(min-width: 960px) 145px, 100px" />
    </div>}
  </section>;
}
