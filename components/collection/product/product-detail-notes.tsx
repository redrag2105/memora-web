import Image from "next/image";
import { ArrowUpRight, Gem } from "lucide-react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import type { CollectionProduct } from "@/components/collection/collection-data";
import type { GemstonePreview } from "@/lib/catalog/gemstone-preview";
import { publicRingPackageNames, type PublicRingPackage } from "@/lib/catalog/public-catalog";
import { PresetConfiguredDetailImage, type PresetModel } from "./preset-configured-image";
import styles from "./preset-product.module.css";

const care = [
  { image: "surface-finish", title: "Protect the finish", copy: "Avoid contact with household chemicals, perfume and cosmetics. Remove your ring before swimming or using cleaning products." },
  { image: "standard-cleaning", title: "Clean gently", copy: "Clean your ring regularly with a soft, lint-free cloth. Use only cleaning products suitable for its metal and gemstone." },
  { image: "protect-shape", title: "Avoid impact & scratches", copy: "Remove your ring during exercise or heavy work. Store it separately in a soft pouch to protect its shape, finish and gemstones." },
];

const ringCoverage = [
  { image: "polishing", title: "Lifetime cleaning & polishing", copy: "Complimentary care to maintain your ring’s natural beauty.", current: "Standard cleaning & polishing" },
  { image: "technical-fault", title: "6-month technical warranty", copy: "Complimentary repairs for covered technical defects.", current: "Technical warranty" },
  { image: "stone-setting", title: "Continued repair support", copy: "Professional repair services beyond your warranty period.", current: "Repair services" },
];

export function ProductDetailNotes({ catalogPhoto, model, color, product, chapter, siblings, material, size, gemstones,
  personalization, memoryEnabled, lifetimeCarePublished }: {
  catalogPhoto?: string; model: Promise<PresetModel | undefined>; color: string; product: CollectionProduct; chapter: string; siblings: CollectionProduct[];
  material?: string; size?: number; gemstones: GemstonePreview[]; personalization?: PublicRingPackage; memoryEnabled: boolean; lifetimeCarePublished: boolean;
}) {
  const stones = new Map<string, number>();
  for (const stone of gemstones) stones.set(stone.name, (stones.get(stone.name) ?? 0) + 1);
  return <>
    <section className={`${styles.lower} ${styles.finer}`} aria-label="The Finer Details">
      <PresetConfiguredDetailImage name={product.name} model={model} color={color} gemstones={gemstones} catalogPhoto={catalogPhoto} />
      <div>
        <h2>The finer details</h2>
        <dl className={styles.specifications}>
          {material && <div><dt>Metal</dt><dd>{material}</dd></div>}
          {size !== undefined && <div><dt>Selected size</dt><dd>{size}</dd></div>}
          {stones.size > 0 && <div><dt>Gemstones</dt><dd>{Array.from(stones, ([name, count]) => `${count} × ${name}`).join(", ")}</dd></div>}
          {personalization && <div><dt>Engraving</dt><dd>{publicRingPackageNames[personalization]}</dd></div>}
          {memoryEnabled && <div><dt>Digital Memory</dt><dd>Included with this ring</dd></div>}
        </dl>
      </div>
    </section>
    <section id="warranty-aftercare" className={styles.lower} aria-labelledby="warranty-title">
      <div className={styles.carePanel}>
        <h2 id="warranty-title">{lifetimeCarePublished ? "Warranty & Lifetime Care" : "Warranty & Care"}</h2>
        <ul className={styles.coverageHighlights}>
          {ringCoverage.map(({ image, title, copy, current }) => <li key={image}>
            <Image src={`/showcase/aftercare/${image}.webp`} alt="" width={80} height={80} />
            <div><h3>{lifetimeCarePublished ? title : current}</h3>{lifetimeCarePublished && <p>{copy}</p>}</div>
          </li>)}
        </ul>
        <table className={styles.coverageTable} aria-label="Warranty and care coverage" aria-describedby="coverage-conditions">
          <thead><tr><th scope="col">Service</th><th scope="col">Complimentary</th><th scope="col">Paid</th></tr></thead>
          <tbody>
            <tr><th scope="row">Standard cleaning &amp; polishing</th><td>{lifetimeCarePublished ? "Lifetime" : "Within care plan benefits"}</td><td>{lifetimeCarePublished ? "—" : "Outside plan benefits"}</td></tr>
            <tr><th scope="row">Technical defects</th><td>{lifetimeCarePublished ? "First 6 months" : "Covered defects · first 12 months"}</td><td>{lifetimeCarePublished ? "After 6 months" : "Outside warranty"}</td></tr>
          </tbody>
        </table>
        <p id="coverage-conditions" className={styles.policyStatus}>Warranty starts at handover. Coverage is subject to inspection.</p>
      </div>
      <div className={styles.carePanel}>
        <h2>Wear &amp; Care Guide</h2>
        <ul className={styles.careList}>
          {care.map(({ image, title, copy }) => <li key={title}>
            <Image src={`/showcase/aftercare/${image}.webp`} alt="" width={128} height={128} /><h3>{title}</h3><p>{copy}</p>
          </li>)}
        </ul>
        {(personalization === "FINGERPRINT" || personalization === "SOUNDWAVE") && <p className={styles.policyStatus}>
          For personalized engravings, consult Memora before intensive polishing or restoration to help preserve the engraved details.
        </p>}
      </div>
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
