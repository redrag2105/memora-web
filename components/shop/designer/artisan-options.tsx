"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { Check, Gem } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { artisanCapabilities, artisanCut, artisanVisualSizeBounds, cutArtwork, settingArtwork, type ArtisanGemId, type ArtisanMaterial } from "@/lib/catalog/artisan-options";
import type { CustomPlacement, StoneAppearance } from "@/lib/design-geometry/custom-placement";
import { StudioOption } from "./editorial/studio-controls";
import styles from "./ivory-creation.module.css";

type MaterialChoice<Id extends string> = { id: Id; name: string; artwork?: string; disabled?: boolean; detail?: string };

export function ArtisanMaterialLibrary({ material, trying, onMaterial }: {
  material?: string; trying?: string;
  onMaterial: (id: ArtisanMaterial) => void;
}) {
  return <AtelierMaterialChoices material={material} trying={trying} onMaterial={onMaterial} choices={artisanCapabilities.materials} />;
}

export function AtelierMaterialChoices<Id extends string>({ material, trying, onMaterial, choices }: {
  material?: string; trying?: string; onMaterial: (id: Id) => void; choices: readonly MaterialChoice<Id>[];
}) {
  return <div className={styles.materialChoices} role="group" aria-label="Material samples" data-studio-materials="">
    {choices.map(({ id, name, artwork, disabled, detail }) =>
      <StudioOption key={id} selected={material === id} disabled={disabled} onSelect={() => onMaterial(id)}>
        {artwork && <span className={styles.materialArtwork} data-metal={artwork} data-studio-appearance-swatch="">
          <Image src={`/showcase/atelier/${artwork}-bypass.webp`} alt="" width={551} height={585} sizes="170px" />
        </span>}<span>{name}{trying === id && <small className="block font-normal">Preview only</small>}
          {detail && <small className="block font-normal">{detail}</small>}</span>
      </StudioOption>)}
  </div>;
}

export const artisanSettingLabels = { rim: "Rim", prongs: "Prong set", flush: "Flush set" } as const;
export const artisanCutLabels = { round: "Round", oval: "Oval", square: "Square" } as const;

export function GemArtwork({ artwork }: { artwork: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? <Gem size={22} aria-hidden />
    : <Image src={artwork} alt="" width={220} height={168} sizes="180px" onError={() => setFailed(true)} />;
}

export function GemstoneOptionCard({ label, artwork, selected, onSelect, disabled }: {
  label: string; artwork: string | ReactNode; selected: boolean; onSelect: () => void; disabled?: boolean;
}) {
  return <button type="button" className={styles.gemCard} onClick={onSelect} aria-pressed={selected} disabled={disabled}>
    <span className={styles.gemArtwork} data-studio-appearance-swatch="">{typeof artwork === "string" ? <GemArtwork key={artwork} artwork={artwork} /> : artwork}</span>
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
  return stone.dimensions.unit === "mm"
    ? `${stone.dimensions.width.toFixed(1)} mm ${stone.provenance.kind === "verified-catalog-reference" ? "catalog size" : "recorded"}`
    : `${(stone.dimensions.width * 100).toFixed(1)}% visual`;
}

export function ArtisanGemSpecification({ stone, setting, onGem, onStone, onSetting, settingNote, settingActions, scale }: {
  stone: StoneAppearance; setting: CustomPlacement["setting"];
  onGem: (id: ArtisanGemId) => void; onStone: (stone: StoneAppearance) => void; onSetting: (setting: CustomPlacement["setting"]) => void;
  settingNote?: string; settingActions?: ReactNode; scale: "verified" | "estimated" | "unavailable";
}) {
  const { dimensions } = stone;
  const sample = stone.provenance.kind === "fixture" ? stone.provenance.id : undefined;
  const relative = dimensions.unit === "normalized" && stone.requestedSizeMm === undefined;
  const nominal = artisanCapabilities.sizeSample;
  const current = stone.requestedSizeMm ?? (dimensions.unit === "mm" ? dimensions.width : nominal.initial);
  const value = relative ? Number((dimensions.width * 100).toFixed(1)) : current;
  const { minimum, maximum } = relative ? artisanVisualSizeBounds(dimensions) : nominal;
  const catalogSize = stone.provenance.kind === "verified-catalog-reference";
  const readOnly = catalogSize || minimum >= maximum || (!relative && (value < minimum || value > maximum));
  const sliderValue = Math.max(minimum, Math.min(maximum, value));
  const unit = relative ? "%" : " mm";
  const sizeName = stone.cut === "round" ? "Diameter" : stone.cut === "oval" ? "Short axis" : "Side length";
  const settings = setting === "rim" ? (["prongs", "flush", "rim"] as const) : artisanCapabilities.settings;
  return <>
    <fieldset className={styles.gemField}>
      <legend>Choose a stone</legend>
      <p className={styles.note}>Samples · Availability confirmed by your jeweler.</p>
      <div className={styles.gemGrid}>{artisanCapabilities.gems.map(({ id, label, artwork }) =>
        <GemstoneOptionCard key={id} label={label} artwork={artwork} selected={sample === id || (!sample && stone.label === label)} onSelect={() => onGem(id)} />)}</div>
    </fieldset>
    <fieldset className={styles.gemField}>
      <legend>Cut</legend>
      <div className={styles.cutGrid}>{artisanCapabilities.cuts.map((cut) =>
        <GemstoneOptionCard key={cut} label={artisanCutLabels[cut]} artwork={cutArtwork[cut]} selected={stone.cut === cut}
          disabled={catalogSize} onSelect={() => onStone(artisanCut(stone, cut))} />)}</div>
      {catalogSize && <p className={styles.note}>The saved catalog cut and size belong to this stone. Choose a sample to explore other options.</p>}
    </fieldset>
    <fieldset className={styles.gemField}>
      <legend>Setting style</legend>
      <div className={styles.gemGrid}>{settings.map((id) => <GemstoneOptionCard key={id} label={artisanSettingLabels[id]}
        artwork={settingArtwork[id]} selected={setting === id} onSelect={() => onSetting(id)} />)}</div>
      {settingNote && <p className={styles.note} role="status">{settingNote}</p>}
      {settingActions}
    </fieldset>
    <div className={styles.gemField}>
      <div className={styles.sizeCaption}><span>Stone size</span><output>{value.toFixed(1)}{unit}</output></div>
      {!readOnly && <Slider appearance="atelier" min={minimum} max={maximum}
        step={nominal.step} value={[sliderValue]} thumbLabel="Stone size" thumbValueText={`${sliderValue.toFixed(1)}${unit}`}
        onValueChange={([next]) => {
          if (relative) {
            const ratio = next / 100 / dimensions.width;
            onStone({ ...stone, requestedSizeMm: undefined, dimensions: { ...dimensions, width: next / 100, length: dimensions.length * ratio, depth: dimensions.depth * ratio } });
          } else onStone({ ...stone, requestedSizeMm: next });
        }} />}
      {relative && !catalogSize && <button type="button" className={styles.link}
        onClick={() => onStone({ ...stone, requestedSizeMm: nominal.initial })}>Enter a requested size in mm</button>}
      {!relative && !catalogSize && dimensions.unit === "normalized" && <button type="button" className={styles.link}
        onClick={() => onStone({ ...stone, requestedSizeMm: undefined })}>Use visual size instead</button>}
      <p className={styles.note}>{sizeName} · {readOnly ? "Saved size needs catalog or scale verification."
        : relative ? value !== sliderValue ? "Adjust the visual size to fit the selected cut." : "Visual scale. Size is relative to the model."
          : scale === "unavailable" ? "Requested size only. No physical preview is available."
            : scale === "estimated" ? "Requested size. The 3D preview uses an estimated scale." : "Requested size. Preview uses calibrated geometry."}</p>
    </div>
  </>;
}
