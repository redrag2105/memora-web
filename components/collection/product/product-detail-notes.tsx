import Image from "next/image";
import { ArrowUpRight, Droplets, Gem, Shield, Sparkles } from "lucide-react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import type { CollectionProduct } from "@/components/collection/collection-data";
import { publicRingPackageNames, type PublicRingPackage } from "@/lib/catalog/public-catalog";
import type { PresetVariant } from "@/lib/catalog/preset-configuration";
import styles from "./preset-product.module.css";

const care = [
  { icon: Droplets, title: "Avoid harsh chemicals", copy: "Take your ring off before using household cleaners or swimming." },
  { icon: Sparkles, title: "Clean gently", copy: "Wipe it with a soft cloth. Ask MEMORA before using a cleaner on a gemstone." },
  { icon: Shield, title: "Protect and store safely", copy: "Avoid knocks and store the ring separately in a soft pouch." },
];

export function ProductDetailNotes({ images, product, chapter, siblings, material, variant, packages }: {
  images: string[]; product: CollectionProduct; chapter: string; siblings: CollectionProduct[]; material?: string;
  variant?: PresetVariant; packages: PublicRingPackage[];
}) {
  const personalization = packages.filter((value) => value !== "NONE").map((value) => publicRingPackageNames[value]);
  return <>
    {(images[1] || material || variant || personalization.length > 0) && <section className={`${styles.lower} ${styles.finer}`} aria-label="The Finer Details">
      {images[1] && <div className={styles.detailImage}><Image src={images[1]} alt={`Detail of ${product.name}`} fill sizes="(min-width: 960px) 42vw, 100vw" /></div>}
      <div>
        <h2>The finer details</h2>
        <dl className={styles.specifications}>
          {material && <div><dt>Material</dt><dd>{material}</dd></div>}
          {variant && <div><dt>Standard blank size</dt><dd>{variant.standardSize}</dd></div>}
          {variant && variant.minSize !== variant.maxSize && <div><dt>Supported size adjustment</dt><dd>{variant.minSize}–{variant.maxSize}</dd></div>}
          {personalization.length > 0 && <div><dt>Available in Studio</dt><dd>{personalization.join(" or ")}</dd></div>}
        </dl>
      </div>
    </section>}
    <section className={styles.lower} aria-label="Warranty and care">
      <h2>Warranty &amp; Care</h2>
      <div className={styles.carePolicies}>
        <details><summary>Warranty and defects</summary><p>Warranty starts when your ring is handed over. MEMORA reviews reported defects and determines whether a repair or remake is covered.</p></details>
        <details><summary>Polishing and resizing</summary><p>MEMORA assesses service and resizing eligibility for each ring. Services outside warranty coverage are quoted for approval. The optional three-year polishing plan is priced separately where available.</p></details>
      </div>
      <ul className={styles.careList}>
        {care.map(({ icon: Icon, title, copy }) => <li key={title}>
          <Icon size={26} strokeWidth={1.35} aria-hidden /><h3>{title}</h3><p>{copy}</p>
        </li>)}
      </ul>
    </section>
    {siblings.length > 0 && <section className={styles.lower} aria-label="Discover other pieces">
      <h2>Discover other pieces</h2>
      <ul className={styles.related}>
        {siblings.slice(0, 3).map((piece) => <li key={piece.id}><Link href={`/collection/${chapter}/${piece.id}`}>
          <div className={styles.relatedImage}>{piece.image ? <Image src={piece.image} fill
            alt={`${piece.name} collection photograph`} sizes="(min-width: 960px) 28vw, 48vw" /> : <Gem size={30} strokeWidth={1.2} aria-hidden />}</div>
          <span>{piece.name}<ArrowUpRight size={16} aria-hidden /></span>
        </Link></li>)}
      </ul>
    </section>}
  </>;
}
