"use client";

import Image from "next/image";
import { useRef, useState, type ReactNode } from "react";
import { useStudioArrival } from "./editorial/use-studio-content-reveal";
import { Check, Gem } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { artisanCapabilities, artisanCut, artisanVisualSizeBounds, cutArtwork, settingArtwork, type ArtisanGemId, type ArtisanMaterial } from "@/lib/catalog/artisan-options";
import type { CustomPlacement, StoneAppearance } from "@/lib/design-geometry/custom-placement";
import styles from "./ivory-creation.module.css";

type MaterialChoice<Id extends string> = { id: Id; name: string; code?: ArtisanMaterial; disabled?: boolean; detail?: string };

const metalSamples = {
  WG14K: ["14K WG", "A soft white tone with a slightly warm cast."],
  WG18K: ["18K WG", "A cool white tone with a clean, bright finish in the preview."],
  YG18K: ["18K YG", "A warm yellow tone that brings out the contours of the band."],
  RG18K: ["18K RG", "A soft rose tone with a warm copper cast."],
  PT950: ["PT950", "A cool, silvery tone with softly defined highlights."],
  SILVER_SAMPLE: ["Silver", "A bright silver tone with crisp highlights in the preview."],
} satisfies Record<ArtisanMaterial, readonly [string, string]>;

export function ArtisanMaterialLibrary({ material, trying, onMaterial }: {
  material?: string; trying?: string;
  onMaterial: (id: ArtisanMaterial) => void;
}) {
  return <AtelierMaterialChoices material={material} trying={trying} onMaterial={onMaterial}
    choices={artisanCapabilities.materials.map((choice) => ({ ...choice, code: choice.id }))} />;
}

export function AtelierMaterialChoices<Id extends string>({ material, trying, onMaterial, choices }: {
  material?: string; trying?: string; onMaterial: (id: Id) => void; choices: readonly MaterialChoice<Id>[];
}) {
  const current = choices.find(({ id }) => id === (trying ?? material));
  const sample = current?.code && metalSamples[current.code];
  const summary = useRef<HTMLDivElement>(null);
  useStudioArrival(summary, current?.id ?? "", "detail");
  return <div className={styles.materialLibrary}>
    <div className={styles.materialChoices} role="group" aria-label="Material samples">
      {choices.map(({ id, name, code, disabled, detail }) => <button key={id} type="button"
        aria-label={detail ? `${name}, ${detail}` : name} aria-pressed={material === id} data-preview={trying === id || undefined}
        disabled={disabled} onClick={() => onMaterial(id)}>
        <span className={styles.metalSwatch} data-metal={code} aria-hidden="true" />
        <span>{code && metalSamples[code] ? metalSamples[code][0] : name}</span>
        {detail && <small>{detail}</small>}
      </button>)}
    </div>
    <div ref={summary} className={styles.materialProfile} aria-live="polite">
      <div><h3>{current?.name ?? "Explore the metals"}</h3>{sample && <span>{trying ? "Preview only" : sample[0]}</span>}</div>
      <p>{sample?.[1] ?? (current ? "View this metal on the ring to compare its appearance." : "Select a swatch to see how its tone looks on the ring.")}</p>
      {current?.detail && <small>{current.detail}</small>}
    </div>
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
