import Image from "next/image";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import type { CollectionProduct } from "@/components/collection/collection-data";
import type { GemstonePreview } from "@/lib/catalog/gemstone-preview";
import { PresetConfiguredDetailImage, type PresetModel } from "./preset-configured-image";
import styles from "./preset-product.module.css";

const care = [
  { image: "surface-finish", title: "Protect the finish", copy: "Keep your ring away from perfume and household cleaners. Take it off before swimming." },
  { image: "standard-cleaning", title: "Clean gently", copy: "Wipe with a soft, lint-free cloth. Choose cleaners suitable for the metal and gemstone." },
  { image: "protect-shape", title: "Avoid impact & scratches", copy: "Take your ring off for exercise or heavy work. Store it separately in a soft pouch." },
];

export type RelatedPreset = CollectionProduct & { catalogRender?: string };

export function splitPresetName(name: string) {
  const [title, ...edition] = name.split(/\s+[-–—]\s+/);
  return { title, edition: edition.join(" – ") };
}

function WarrantyComparison({ lifetime }: { lifetime: boolean }) {
  const services = [
    { key: "cleaning", name: "Standard cleaning & polishing",
      complimentary: lifetime ? "Lifetime" : "Within care plan benefits", paid: lifetime ? "—" : "Outside plan benefits" },
    { key: "defects", name: "Covered technical defects",
      complimentary: lifetime ? "First 6 months" : "First 12 months", paid: lifetime ? "After 6 months" : "Outside warranty" },
  ];
  return <table role="table" className={styles.coverageTable} aria-labelledby="warranty-title" aria-describedby="coverage-conditions">
    <colgroup><col className={styles.coverageService} /><col className={styles.coverageTerm} span={2} /></colgroup>
    <thead role="rowgroup"><tr role="row">
      <th scope="col" role="columnheader">Service</th>
      <th scope="col" role="columnheader" id="coverage-complimentary">Complimentary</th>
      <th scope="col" role="columnheader" id="coverage-paid">Paid</th>
    </tr></thead>
    <tbody role="rowgroup">
      {services.map(({ key, name, complimentary, paid }) => <tr role="row" key={key}>
        <th scope="row" role="rowheader" id={`coverage-${key}`}>{name}</th>
        <td role="cell" headers={`coverage-${key} coverage-complimentary`}>
          <span className={styles.coverageLabel} aria-hidden="true">Complimentary</span>{complimentary}
        </td>
        <td role="cell" headers={`coverage-${key} coverage-paid`}>
          <span className={styles.coverageLabel} aria-hidden="true">Paid</span>{paid}
        </td>
      </tr>)}
    </tbody>
  </table>;
}

export function ProductDetailNotes({ catalogPhoto, model, color, product, chapter, collectionName, siblings, material, size, gemstones,
  engraving, noEngraving, memoryStatus, lifetimeCarePublished, unresolved }: {
  catalogPhoto?: string; model: Promise<PresetModel | undefined>; color: string; product: CollectionProduct; chapter: string; collectionName: string; siblings: RelatedPreset[];
  material?: string; size?: number; gemstones: GemstonePreview[]; engraving: readonly { name: string; status: string }[];
  noEngraving: boolean; memoryStatus: string; lifetimeCarePublished: boolean;
  unresolved: { metal: boolean; size: boolean; gemstones: boolean; personalization: boolean };
}) {
  const related = siblings.filter(({ id }) => id.toLowerCase() !== product.id.toLowerCase()).slice(0, 3);
  return <div className={`${styles.contentRail} ${styles.productStory}`}>
    <nav className={styles.storyNav} aria-label="Product information">
      <a href="#finer-details">The finer details</a>
      <a href="#warranty-aftercare">Warranty &amp; care</a>
      {related.length > 0 && <a href="#related-pieces">Other pieces</a>}
    </nav>
    <section id="finer-details" className={styles.finer} aria-labelledby="details-title">
      <PresetConfiguredDetailImage name={product.name} model={model} color={color} gemstones={gemstones} catalogPhoto={catalogPhoto} editorial />
      <div>
        <h2 id="details-title">The finer details</h2>
        <dl className={styles.specifications}>
          <div><dt>Collection</dt><dd>{collectionName}</dd></div>
          {(material || unresolved.metal) && <div><dt>Metal</dt><dd>{unresolved.metal ? "Needs review" : material}</dd></div>}
          {(size !== undefined || unresolved.size) && <div><dt>Selected size</dt><dd>{unresolved.size ? "Needs review" : size}</dd></div>}
          {gemstones.map(({ name, slotNumber, shape, dimensionLengthMm, dimensionWidthMm }) => <div key={slotNumber}>
            <dt>{`Gemstone · Setting ${slotNumber}`}</dt>
            <dd>{[name, shape?.toLowerCase().replaceAll("_", " "), dimensionLengthMm && dimensionWidthMm && `${dimensionLengthMm} × ${dimensionWidthMm} mm`].filter(Boolean).join(" · ")}</dd>
          </div>)}
          {unresolved.gemstones && <div><dt>Gemstones</dt><dd>Some selections need review</dd></div>}
          <div><dt>Engraving</dt><dd>{engraving.length
            ? <ul className="grid gap-1">{engraving.map(({ name, status }) => <li key={name}>
              {name}<span className="block text-xs text-shop-muted">{status}</span>
            </li>)}</ul>
            : noEngraving ? "No engraving" : unresolved.personalization ? "Needs review" : "Selection pending"}</dd></div>
          <div><dt>Digital Memory &amp; WebAR</dt><dd>{memoryStatus}</dd></div>
        </dl>
      </div>
    </section>
    <div className={styles.aftercare}>
      <section id="warranty-aftercare" className={styles.carePanel} aria-labelledby="warranty-title">
        <h2 id="warranty-title">Warranty &amp; Care</h2>
        <WarrantyComparison lifetime={lifetimeCarePublished} />
        <p id="coverage-conditions" className={styles.policyStatus}>Warranty starts at handover. Eligibility is subject to inspection and applicable conditions.</p>
      </section>
      <section className={styles.carePanel} aria-labelledby="wear-title">
        <h2 id="wear-title">Wear &amp; Care Guide</h2>
        <ul className={styles.careList}>
          {care.map(({ image, title, copy }) => <li key={title}>
            <Image src={`/showcase/aftercare/${image}.webp`} alt="" width={256} height={256} sizes="(min-width: 768px) 160px, 96px" />
            <div><h3>{title}</h3><p>{copy}</p></div>
          </li>)}
        </ul>
        {engraving.length > 0 && <p className={`${styles.policyStatus} ${styles.wearNote}`}>
          Consult Memora before intensive polishing or restoration to protect your engraving.
        </p>}
      </section>
    </div>
    {related.length > 0 && <section id="related-pieces" className={styles.storyRelated} aria-labelledby="related-title">
      <div className={styles.relatedHeading}>
        <h2 id="related-title">Discover other pieces</h2>
        <Link href={`/collection/${chapter}#pieces`}>Explore {collectionName}</Link>
      </div>
      <ul className={styles.related}>
        {related.map((piece) => {
          const image = piece.catalogRender || piece.image;
          const { title, edition } = splitPresetName(piece.name);
          return <li key={piece.id}><Link href={`/collection/${chapter}/${piece.id}`}>
          <div className={styles.relatedImage}>{image ? <Image src={image} fill alt=""
            sizes="(min-width: 1570px) 470px, (min-width: 768px) 32vw, 48vw" /> : <span>Image unavailable</span>}</div>
          <h3>{title}</h3>
          {(edition || piece.subtitle) && <p>{edition || piece.subtitle}</p>}
          </Link></li>;
        })}
      </ul>
    </section>}
  </div>;
}
