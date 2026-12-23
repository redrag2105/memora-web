"use client";

import Image from "next/image";
import { useState } from "react";
import { Check, Gem } from "lucide-react";
import { artisanCapabilities, artisanCut, cutArtwork, settingArtwork, type ArtisanFinish, type ArtisanGemId, type ArtisanMaterial } from "@/lib/catalog/artisan-options";
import type { CustomPlacement, StoneAppearance } from "@/lib/design-geometry/custom-placement";
import { StudioOption } from "./editorial/studio-controls";
import styles from "./ivory-creation.module.css";

export function ArtisanMaterialLibrary({ material, trying, finish, onMaterial, onFinish }: {
  material?: ArtisanMaterial; trying?: ArtisanMaterial; finish?: ArtisanFinish;
  onMaterial: (id: ArtisanMaterial) => void; onFinish: (id: ArtisanFinish) => void;
}) {
  return <>
    <p className={styles.note}>Material and finish samples. Availability for this shape needs verification.</p>
    <div className={styles.materialChoices} role="group" aria-label="Material samples">
      {artisanCapabilities.materials.map(({ id, name, artwork }) =>
        <StudioOption key={id} selected={material === id} onSelect={() => onMaterial(id)}>
          <span className={styles.materialArtwork} data-metal={artwork}>
            <Image src={`/showcase/atelier/${artwork}-bypass.webp`} alt="" width={551} height={585} sizes="170px" />
          </span><span>{name}{trying === id && <small className="block font-normal">Preview only</small>}</span>
        </StudioOption>)}
    </div>
    <details className={styles.placementSettings}>
      <summary>Finish{finish && ` · ${artisanCapabilities.finishes.find(({ id }) => id === finish)?.label}`}</summary>
      <div className={styles.artisanChoices} role="group" aria-label="Finish samples">
        {artisanCapabilities.finishes.map(({ id, label, note }) =>
          <StudioOption key={id} selected={id === finish} onSelect={() => onFinish(id)} className="items-start">
            <span className={styles.finishSample} data-finish={id} aria-hidden />
            <span>{label}<small className="block font-normal">{note}</small></span>
          </StudioOption>)}
      </div>
    </details>
  </>;
}

export const artisanSettingLabels = { rim: "Rim", prongs: "Prong set", flush: "Flush set" } as const;
const cutLabels = { round: "Round", oval: "Oval", square: "Square" } as const;

export function GemArtwork({ artwork }: { artwork: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? <Gem size={22} aria-hidden />
    : <Image src={artwork} alt="" width={220} height={168} sizes="180px" onError={() => setFailed(true)} />;
}

export function GemstoneOptionCard({ label, artwork, selected, onSelect }: {
  label: string; artwork: string; selected: boolean; onSelect: () => void;
}) {
  return <button type="button" className={styles.gemCard} onClick={onSelect} aria-pressed={selected}>
    <span className={styles.gemArtwork}><GemArtwork key={artwork} artwork={artwork} /></span>
    <span>{label}</span>
    {selected && <Check size={13} className={styles.gemCheck} aria-hidden />}
  </button>;
}

export function stoneSampleArtwork(stone: StoneAppearance) {
  const sample = stone.provenance.kind === "fixture" ? stone.provenance.id : undefined;
  return artisanCapabilities.gems.find(({ id, label }) => id === sample || label === stone.label)?.artwork ?? cutArtwork[stone.cut];
}

export function stoneSizeLabel(stone: StoneAppearance) {
  const requested = stone.requestedSizeMm;
  if (requested !== undefined) return `${requested.toFixed(1)} mm requested`;
  return stone.dimensions.unit === "mm" ? `${stone.dimensions.width.toFixed(1)} mm saved`
    : `${(stone.dimensions.width * 100).toFixed(1)}% visual`;
}

export function ArtisanGemSpecification({ stone, setting, onGem, onStone, onSetting, flush, scale }: {
  stone: StoneAppearance; setting: CustomPlacement["setting"];
  onGem: (id: ArtisanGemId) => void; onStone: (stone: StoneAppearance) => void; onSetting: (setting: CustomPlacement["setting"]) => void;
  flush: boolean; scale: "verified" | "estimated" | "unavailable";
}) {
  const { dimensions } = stone;
  const sample = stone.provenance.kind === "fixture" ? stone.provenance.id : undefined;
  const relative = scale === "unavailable" && dimensions.unit === "normalized" && stone.requestedSizeMm === undefined;
  const nominal = artisanCapabilities.sizeSample;
  const current = stone.requestedSizeMm ?? (dimensions.unit === "mm" ? dimensions.width : nominal.initial);
  const value = relative ? Number((dimensions.width * 100).toFixed(1)) : current;
  const { min, max } = artisanCapabilities.dimensions;
  const minimum = relative ? min * 100 : nominal.minimum;
  const maximum = relative ? max * 100 : nominal.maximum;
  const catalogSize = stone.provenance.kind === "verified-catalog-reference";
  const readOnly = catalogSize || value < minimum || value > maximum;
  const unit = relative ? "%" : " mm";
  const sizeName = stone.cut === "round" ? "Diameter" : stone.cut === "oval" ? "Short axis" : "Side length";
  const settings = setting === "rim" ? (["prongs", "flush", "rim"] as const) : artisanCapabilities.settings;
  return <>
    <fieldset className={styles.gemField}>
      <legend>Choose your gemstone</legend>
      <p className={styles.note}>Illustrative samples. MEMORA checks availability during assessment.</p>
      <div className={styles.gemGrid}>{artisanCapabilities.gems.map(({ id, label, artwork }) =>
        <GemstoneOptionCard key={id} label={label} artwork={artwork} selected={sample === id || (!sample && stone.label === label)} onSelect={() => onGem(id)} />)}</div>
    </fieldset>
    <h3>Refine your stone</h3>
    <fieldset className={styles.gemField}>
      <legend>Cut</legend>
      <div className={styles.cutGrid}>{artisanCapabilities.cuts.map((cut) =>
        <GemstoneOptionCard key={cut} label={cutLabels[cut]} artwork={cutArtwork[cut]} selected={stone.cut === cut}
          onSelect={() => onStone(artisanCut(stone, cut))} />)}</div>
    </fieldset>
    <fieldset className={styles.gemField}>
      <legend>Setting</legend>
      <div className={styles.gemGrid}>{settings.map((id) => <GemstoneOptionCard key={id} label={artisanSettingLabels[id]}
        artwork={settingArtwork[id]} selected={setting === id} onSelect={() => onSetting(id)} />)}</div>
      {setting === "flush" && <p className={styles.note}>{flush ? "Recessed visual study. A jeweler verifies the seat and clearance."
        : "This shape has no Flush preview. Keep it as a preference, or try Prong set."}</p>}
    </fieldset>
    <div className={styles.gemField}>
      <div className={styles.sizeCaption}><label htmlFor="artisan-stone-size">Stone size</label><output htmlFor="artisan-stone-size">{value.toFixed(1)}{unit}</output></div>
      {!readOnly && <input id="artisan-stone-size" className={styles.stoneSlider} type="range" min={minimum} max={maximum}
        step={.1} value={value} aria-valuetext={`${value.toFixed(1)}${unit}`}
        onChange={(event) => {
          const next = event.currentTarget.valueAsNumber;
          if (relative) {
            const ratio = next / 100 / dimensions.width;
            onStone({ ...stone, requestedSizeMm: undefined, dimensions: { ...dimensions, width: next / 100, length: dimensions.length * ratio, depth: dimensions.depth * ratio } });
          } else onStone({ ...stone, requestedSizeMm: next });
        }} />}
      {relative && !catalogSize && <button type="button" className={styles.link}
        onClick={() => onStone({ ...stone, requestedSizeMm: nominal.initial })}>Enter a requested size in mm</button>}
      {!relative && !catalogSize && scale === "unavailable" && dimensions.unit === "normalized" && <button type="button" className={styles.link}
        onClick={() => onStone({ ...stone, requestedSizeMm: undefined })}>Use visual size instead</button>}
      <p className={styles.note}>{sizeName} · {readOnly ? "Saved size needs catalog or scale verification."
        : relative ? "Visual scale. This model has no usable diameter estimate."
          : scale === "unavailable" ? "Requested size only. No physical preview is available."
            : scale === "estimated" ? "Requested size. The 3D preview uses an estimated scale." : "Requested size. Preview uses calibrated geometry."}</p>
    </div>
  </>;
}
