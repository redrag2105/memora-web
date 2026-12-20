import Image from "next/image";
import { ArrowUpRight, Gem } from "lucide-react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import type { CollectionProduct } from "@/components/collection/collection-data";
import type { GemstonePreview } from "@/lib/catalog/gemstone-preview";
import { publicRingPackageNames, type PublicRingPackage } from "@/lib/catalog/public-catalog";
import { PresetConfiguredDetailImage, type PresetModel } from "./preset-configured-image";
import styles from "./preset-product.module.css";

const care = [
  { image: "surface-finish", title: "Protect the finish", copy: "Keep your ring away from perfume and household cleaners. Take it off before swimming." },
  { image: "standard-cleaning", title: "Clean gently", copy: "Wipe with a soft, lint-free cloth. Choose cleaners suitable for the metal and gemstone." },
  { image: "protect-shape", title: "Avoid impact & scratches", copy: "Take your ring off for exercise or heavy work. Store it separately in a soft pouch." },
];

export type RelatedPreset = CollectionProduct & { catalogRender?: string };

export function ProductDetailNotes({ catalogPhoto, model, color, product, chapter, collectionName, siblings, material, size, gemstones,
  personalization, memoryEnabled, lifetimeCarePublished, unresolved }: {
  catalogPhoto?: string; model: Promise<PresetModel | undefined>; color: string; product: CollectionProduct; chapter: string; collectionName: string; siblings: RelatedPreset[];
  material?: string; size?: number; gemstones: GemstonePreview[]; personalization?: PublicRingPackage; memoryEnabled: boolean; lifetimeCarePublished: boolean;
  unresolved: { metal: boolean; size: boolean; gemstones: boolean; personalization: boolean };
}) {
  return <>
    <section className={`${styles.lower} ${styles.finer}`} aria-label="The Finer Details">
      <PresetConfiguredDetailImage name={product.name} model={model} color={color} gemstones={gemstones} catalogPhoto={catalogPhoto} />
      <div>
        <h2>The finer details</h2>
        <dl className={styles.specifications}>
          <div><dt>Collection</dt><dd>{collectionName}</dd></div>
          {material && <div><dt>Metal</dt><dd>{material}</dd></div>}
          {unresolved.metal && <div><dt>Metal</dt><dd>Needs review</dd></div>}
          {size !== undefined && <div><dt>Selected size</dt><dd>{size}</dd></div>}
          {unresolved.size && <div><dt>Selected size</dt><dd>Needs review</dd></div>}
          {gemstones.map(({ name, slotNumber, shape, dimensionLengthMm, dimensionWidthMm }) => <div key={slotNumber}>
            <dt>{`Gemstone · Setting ${slotNumber}`}</dt>
            <dd>{[name, shape?.toLowerCase().replaceAll("_", " "), dimensionLengthMm && dimensionWidthMm && `${dimensionLengthMm} × ${dimensionWidthMm} mm`].filter(Boolean).join(" · ")}</dd>
          </div>)}
          {unresolved.gemstones && <div><dt>Gemstones</dt><dd>Some selections need review</dd></div>}
          {personalization && <div><dt>Engraving</dt><dd>{personalization === "NONE" ? "No engraving" : publicRingPackageNames[personalization]}</dd></div>}
          {unresolved.personalization && <div><dt>Engraving</dt><dd>Needs review</dd></div>}
          {memoryEnabled && <div><dt>Digital Memory</dt><dd>Included with this ring</dd></div>}
        </dl>
      </div>
    </section>
    <section id="warranty-aftercare" className={`${styles.lower} ${styles.aftercare}`} aria-labelledby="warranty-title">
      <div className={styles.carePanel}>
        <h2 id="warranty-title">Warranty &amp; Care</h2>
        <table className={styles.coverageTable} aria-label="Warranty and care coverage" aria-describedby="coverage-conditions">
          <colgroup><col className={styles.coverageService} /><col className={styles.coverageComplimentary} /><col /></colgroup>
          <thead><tr><th scope="col">Service</th><th scope="col">Complimentary</th><th scope="col">Paid</th></tr></thead>
          <tbody>
            <tr><th scope="row">Standard cleaning &amp; polishing</th><td>{lifetimeCarePublished ? "Lifetime" : "Within care plan benefits"}</td><td>{lifetimeCarePublished ? "—" : "Outside plan benefits"}</td></tr>
            <tr><th scope="row">Covered technical defects</th><td>{lifetimeCarePublished ? "First 6 months" : "First 12 months"}</td><td>{lifetimeCarePublished ? "After 6 months" : "Outside warranty"}</td></tr>
          </tbody>
        </table>
        <p id="coverage-conditions" className={styles.policyStatus}>Warranty starts at handover. Eligibility is subject to inspection and applicable conditions.</p>
      </div>
      <div className={styles.carePanel}>
        <h2>Wear &amp; Care Guide</h2>
        <ul className={styles.careList}>
          {care.map(({ image, title, copy }) => <li key={title}>
            <Image src={`/showcase/aftercare/${image}.webp`} alt="" width={128} height={128} /><h3>{title}</h3><p>{copy}</p>
          </li>)}
        </ul>
        {(personalization === "FINGERPRINT" || personalization === "SOUNDWAVE") && <p className={styles.policyStatus}>
          Consult Memora before intensive polishing or restoration to protect your engraving.
        </p>}
      </div>
    </section>
    {siblings.length > 0 && <section className={styles.lower} aria-label="Discover other pieces">
      <h2>Discover other pieces</h2>
      <ul className={styles.related}>
        {siblings.slice(0, 3).map((piece) => {
          const image = piece.image || piece.catalogRender;
          return <li key={piece.id}><Link href={`/collection/${chapter}/${piece.id}`}>
          <div className={styles.relatedImage}>{image ? <Image src={image} fill
            alt="" className={!piece.image ? styles.relatedRender : undefined} sizes="(min-width: 960px) 28vw, 48vw" /> : <Gem size={30} strokeWidth={1.2} aria-hidden />}</div>
          <span>{piece.name}<ArrowUpRight size={16} aria-hidden /></span>
          </Link></li>;
        })}
      </ul>
    </section>}
  </>;
}
