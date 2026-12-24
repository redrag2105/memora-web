"use client";

import Image from "next/image";
import { useState } from "react";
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

function RelatedPiece({ piece, chapter }: { piece: RelatedPreset; chapter: string }) {
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const image = [...piece.gallery, piece.image, piece.catalogRender].find((source) => source && !failedSources.includes(source));
  const smallRender = image?.startsWith("/image/order-rings/");
  const { title, edition } = splitPresetName(piece.name);
  return <li>
    <Link href={`/collection/${chapter}/${piece.id}`}>
      <div className={styles.relatedImage}>
        {image ? smallRender
          ? <Image src={image} alt="" width={192} height={192} unoptimized onError={() => setFailedSources((sources) => [...sources, image])} />
          : <Image src={image} alt="" fill sizes="(min-width: 1552px) 460px, (min-width: 768px) 31vw, 46vw"
            onError={() => setFailedSources((sources) => [...sources, image])} />
          : <span>Image unavailable</span>}
      </div>
      <h3>{title}</h3>
      {(edition || piece.subtitle) && <p>{edition || piece.subtitle}</p>}
    </Link>
  </li>;
}

function WarrantyComparison({ lifetime }: { lifetime: boolean }) {
  const services = [
    { key: "cleaning", name: "Standard cleaning & polishing",
      complimentary: lifetime ? "Lifetime" : "Within care plan benefits", paid: lifetime ? "—" : "Outside plan benefits" },
    { key: "defects", name: "Covered technical defects",
      complimentary: lifetime ? "First 6 months" : "First 12 months", paid: lifetime ? "After 6 months" : "Outside warranty" },
  ];
  return <table role="table" className={styles.coverageTable} aria-labelledby="warranty-title" aria-describedby="coverage-conditions">
    <colgroup><col className={styles.coverageService} /><col className={styles.coverageComplimentary} /><col /></colgroup>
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
  noEngraving: boolean; memoryStatus?: string; lifetimeCarePublished: boolean;
  unresolved: { metal: boolean; size: boolean; gemstones: boolean; personalization: boolean };
}) {
  const related = siblings.filter(({ id }) => id.toLowerCase() !== product.id.toLowerCase()).slice(0, 3);
  return <div className={`${styles.contentRail} ${styles.productStory}`}>
    <nav className={styles.storyNav} aria-label="Product information">
      <a href="#finer-details">The finer details</a>
      <a href="#warranty-aftercare">Warranty &amp; Care</a>
      {related.length > 0 && <a href="#related-pieces">Other pieces</a>}
    </nav>
    <section id="finer-details" tabIndex={-1} className={styles.finer} aria-labelledby="details-title">
      <h2 id="details-title" className={styles.sectionTitle}>The finer details</h2>
      <PresetConfiguredDetailImage name={product.name} model={model} color={color} gemstones={gemstones} catalogPhoto={catalogPhoto} editorial
        allowConfigured={Boolean(material) && !unresolved.metal && !unresolved.gemstones} />
      <div className={styles.detailGroups}>
        <section aria-labelledby="detail-piece-title">
          <h3 id="detail-piece-title">The piece</h3>
          <dl className={styles.detailRows}>
            <div><dt>Collection</dt><dd>{collectionName}</dd></div>
            <div><dt>Design</dt><dd>{product.name}</dd></div>
          </dl>
        </section>
        <section aria-labelledby="detail-configuration-title">
          <h3 id="detail-configuration-title">Ring configuration</h3>
          <dl className={styles.detailRows}>
            <div><dt>Material</dt><dd>{unresolved.metal ? "Needs review" : material ?? "Not selected"}</dd></div>
            <div><dt>Ring size</dt><dd>{unresolved.size ? "Needs review" : size ?? "Not selected"}</dd></div>
            {gemstones.map(({ name, slotNumber, shape, dimensionLengthMm, dimensionWidthMm }) => <div key={slotNumber}>
              <dt>{`Gemstone · Setting ${slotNumber}`}</dt>
              <dd>{name}
                {(shape || (dimensionLengthMm && dimensionWidthMm)) && <small>{[
                  shape?.toLowerCase().replaceAll("_", " "), dimensionLengthMm && dimensionWidthMm && `${dimensionLengthMm} × ${dimensionWidthMm} mm`,
                ].filter(Boolean).join(" · ")}</small>}
              </dd>
            </div>)}
            {unresolved.gemstones && <div><dt>Gemstones</dt><dd>Some selections need review</dd></div>}
          </dl>
        </section>
        <section aria-labelledby="detail-personalization-title">
          <h3 id="detail-personalization-title">Personalization</h3>
          <dl className={styles.detailRows}>
            {engraving.length ? engraving.map(({ name, status }) => <div key={name}><dt>{name}</dt><dd>{status}</dd></div>)
              : <div><dt>Engraving</dt><dd>{noEngraving ? "No engraving" : unresolved.personalization ? "Needs review" : "Selection pending"}</dd></div>}
            {memoryStatus && <div><dt>Digital Memory &amp; WebAR</dt><dd>{memoryStatus}</dd></div>}
          </dl>
        </section>
      </div>
    </section>
    <div className={styles.aftercare}>
      <section id="warranty-aftercare" tabIndex={-1} className={styles.carePanel} aria-labelledby="warranty-title">
        <h2 id="warranty-title" className={styles.sectionTitle}>Warranty &amp; Care</h2>
        <WarrantyComparison lifetime={lifetimeCarePublished} />
        <p id="coverage-conditions" className={styles.policyStatus}>Warranty starts at handover. Eligibility is subject to inspection and applicable conditions.</p>
      </section>
      <section className={styles.carePanel} aria-labelledby="wear-title">
        <h2 id="wear-title" className={styles.sectionTitle}>Wear &amp; Care Guide</h2>
        <ul className={styles.careList}>
          {care.map(({ image, title, copy }) => <li key={title}>
            <Image src={`/showcase/aftercare/${image}.webp`} alt="" width={256} height={256} sizes="(min-width: 768px) 120px, 96px" />
            <div><h3>{title}</h3><p>{copy}</p></div>
          </li>)}
        </ul>
        {engraving.length > 0 && <p className={`${styles.policyStatus} ${styles.wearNote}`}>
          Consult Memora before intensive polishing or restoration to protect your engraving.
        </p>}
      </section>
    </div>
    {related.length > 0 && <section id="related-pieces" tabIndex={-1} className={styles.storyRelated} aria-labelledby="related-title">
      <div className={styles.relatedHeading}>
        <h2 id="related-title" className={styles.sectionTitle}>Discover other pieces</h2>
        <Link href={`/collection/${chapter}#pieces`} aria-label={`Explore the ${collectionName} collection`}>Explore collection</Link>
      </div>
      <ul className={styles.related}>
        {related.map((piece) => <RelatedPiece key={piece.id} piece={piece} chapter={chapter} />)}
      </ul>
    </section>}
  </div>;
}
