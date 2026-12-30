"use client";

import Image from "next/image";
import { useRef, useState, type ReactNode } from "react";
import { useStudioArrival } from "./editorial/use-studio-content-reveal";
import { Check, ChevronDown, Gem } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Slider } from "@/components/ui/slider";
import { artisanCapabilities, artisanCut, artisanVisualSizeBounds, cutArtwork, type ArtisanGemId, type ArtisanMaterial } from "@/lib/catalog/artisan-options";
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

export function ArtisanMaterialLibrary({ material, trying, onMaterial, onReturn, needsReview }: {
  material?: string; trying?: string;
  onMaterial: (id: ArtisanMaterial) => void;
  onReturn?: () => void;
  needsReview?: boolean;
}) {
  return <AtelierMaterialChoices material={material} trying={trying} onMaterial={onMaterial}
    swatches onReturn={onReturn} needsReview={needsReview}
    choices={artisanCapabilities.materials.map((choice) => ({ ...choice, code: choice.id }))} />;
}

export function AtelierMaterialChoices<Id extends string>({ material, trying, onMaterial, choices, swatches, onReturn, needsReview }: {
  material?: string; trying?: string; onMaterial: (id: Id) => void; choices: readonly MaterialChoice<Id>[];
  swatches?: boolean; onReturn?: () => void; needsReview?: boolean;
}) {
  const current = choices.find(({ id }) => id === (trying ?? material));
  const sample = current?.code && metalSamples[current.code];
  const summary = useRef<HTMLDivElement>(null);
  useStudioArrival(summary, current?.id ?? "", "detail");
  return <div className={styles.materialLibrary} data-studio-swatches={swatches || undefined}>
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
      {(!swatches || current) && <div><h3>{current?.name ?? "Explore the metals"}</h3>
        {(trying || sample && !swatches) && <span>{trying ? "Preview only" : sample?.[0]}</span>}</div>}
      <p>{sample?.[1] ?? (current ? "View this metal on the ring to compare its appearance." : "Select a swatch to see how its tone looks on the ring.")}</p>
      {current?.detail && <small>{current.detail}</small>}
      {swatches && trying && onReturn && <button type="button" className={`${styles.link} justify-self-start`} onClick={onReturn}>Return to selected metal</button>}
      {swatches && !trying && current && needsReview && <small className={styles.materialReview}>Subject to jeweler review</small>}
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
      <legend className="sr-only">Stone samples</legend>
      <div className={styles.stoneTray}>{artisanCapabilities.gems.map(({ id, label, artwork }) =>
        <GemstoneOptionCard key={id} label={label.replace(/ (green|red|blue)$/, "")} artwork={artwork} selected={sample === id || (!sample && stone.label === label)} onSelect={() => onGem(id)} />)}</div>
    </fieldset>
    <div className={styles.stoneRow} role="group" aria-label="Cut">
      <strong>Cut</strong>
      {artisanCapabilities.cuts.map((cut) =>
        <button type="button" key={cut} aria-pressed={stone.cut === cut} disabled={catalogSize} onClick={() => onStone(artisanCut(stone, cut))}>
          <i data-cut={cut} aria-hidden />{artisanCutLabels[cut]}
        </button>)}
    </div>
    {catalogSize && <p className={styles.note}>The saved catalog cut and size belong to this stone. Choose a sample to explore other options.</p>}
    <div className={styles.stoneRow} role="group" aria-label="Setting">
      <strong>Setting</strong>
      {settings.map((id) => <button type="button" key={id} aria-pressed={setting === id} onClick={() => onSetting(id)}>
        <i data-setting={id} aria-hidden />{id === "prongs" ? "Prong" : id === "flush" ? "Flush" : "Rim"}
      </button>)}
    </div>
      {settingNote && <p className={styles.note} role="status">{settingNote}</p>}
      {settingActions}
    <div className={styles.stoneRow}>
      <strong>Size</strong>
      {!readOnly && <Slider appearance="atelier" min={minimum} max={maximum}
        step={nominal.step} value={[sliderValue]} thumbLabel="Stone size" thumbValueText={`${sliderValue.toFixed(1)}${unit}`}
        onValueChange={([next]) => {
          if (relative) {
            const ratio = next / 100 / dimensions.width;
            onStone({ ...stone, requestedSizeMm: undefined, dimensions: { ...dimensions, width: next / 100, length: dimensions.length * ratio, depth: dimensions.depth * ratio } });
          } else onStone({ ...stone, requestedSizeMm: next });
        }} />}
      {!catalogSize && dimensions.unit === "normalized" ? <DropdownMenu>
        <DropdownMenuTrigger asChild><button type="button" className={styles.stoneUnit} aria-label={`Change size unit, ${value.toFixed(1)}${unit}`}>
          {value.toFixed(1)}{unit}<ChevronDown size={14} aria-hidden />
        </button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => { if (relative) onStone({ ...stone, requestedSizeMm: nominal.initial }); }}>Millimetres · {sizeName}</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => { if (!relative) onStone({ ...stone, requestedSizeMm: undefined }); }}>Visual size · %</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu> : <output>{value.toFixed(1)}{unit}</output>}
    </div>
    <p className={styles.note}>{readOnly ? "Saved size needs catalog or scale verification."
      : relative ? value !== sliderValue ? "Adjust the visual size to fit the selected cut." : "Visual size only. Your jeweler will check availability."
        : scale === "unavailable" ? "Requested size only. No physical preview is available."
          : scale === "estimated" ? "Approximate preview. Your jeweler will check availability." : "Calibrated preview. Your jeweler will check availability."}</p>
  </>;
}
