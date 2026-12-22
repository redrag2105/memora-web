"use client";

import Image from "next/image";
import { Circle, Diamond, Gem, Square } from "lucide-react";
import { artisanCapabilities, type ArtisanFinish, type ArtisanGemId, type ArtisanMaterial } from "@/lib/catalog/artisan-options";
import type { CustomPlacement, StoneAppearance } from "@/lib/design-geometry/custom-placement";
import { StudioOption, studioSelection } from "./editorial/studio-controls";
import styles from "./ivory-creation.module.css";

export function ArtisanMaterialLibrary({ material, finish, onMaterial, onFinish }: {
  material?: ArtisanMaterial; finish?: ArtisanFinish;
  onMaterial: (id: ArtisanMaterial) => void; onFinish: (id: ArtisanFinish) => void;
}) {
  return <>
    <p className={styles.note}>Material and finish samples. Availability for this shape needs verification.</p>
    <div className={styles.materialChoices} role="group" aria-label="Material samples">
      {artisanCapabilities.materials.map(({ id, name, artwork }) =>
        <StudioOption key={id} selected={material === id} onSelect={() => onMaterial(id)}>
          <span className={styles.materialArtwork} data-metal={artwork}>
            <Image src={`/showcase/atelier/${artwork}-bypass.webp`} alt="" width={551} height={585} sizes="170px" />
          </span>{name}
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

const cutIcons = { round: Circle, oval: Circle, square: Square };
const axisNames = { width: "Width", length: "Length", depth: "Depth" };
const settings = [
  ["rim", "Rim", "A collar surrounds the stone."],
  ["prongs", "Prongs", "Four raised prongs hold the stone."],
  ["flush", "Flush", "A recessed seat keeps the stone near the band surface."],
] as const;
export const artisanSettingLabels = { rim: "Rim", prongs: "Prongs", flush: "Flush" } as const;

export function ArtisanGemSpecification({ stone, setting, onGem, onStone, onSetting }: {
  stone: StoneAppearance; setting: CustomPlacement["setting"];
  onGem: (id: ArtisanGemId) => void; onStone: (stone: StoneAppearance) => void; onSetting: (setting: CustomPlacement["setting"]) => void;
}) {
  const { dimensions } = stone;
  const sample = stone.provenance.kind === "fixture" ? stone.provenance.id : undefined;
  const isRound = stone.cut === "round";
  const relative = dimensions.unit === "normalized";
  return <>
    <div className={styles.artisanChoices} role="group" aria-label="Gemstone samples">
      {artisanCapabilities.gems.map(({ id, label, swatch }) =>
        <StudioOption key={id} selected={sample === id || (!sample && stone.label === label)} onSelect={() => onGem(id)}>
          <span aria-hidden className={`grid size-7 shrink-0 place-items-center rounded-full text-white ${swatch}`}><Gem size={15} className={id === "cz" || id === "moissanite" ? "text-slate-700" : undefined} /></span>
          {label}
        </StudioOption>)}
    </div>
    <fieldset className="grid gap-2">
      <legend className="mb-1 font-semibold">Cut</legend>
      <div className="flex flex-wrap gap-2">
        {artisanCapabilities.cuts.map((cut) => {
          const Icon = cutIcons[cut];
          return <button key={cut} type="button" aria-pressed={stone.cut === cut} className={studioSelection}
            onClick={() => onStone({ ...stone, cut, dimensions: cut === "round" ? { ...dimensions, length: dimensions.width } : dimensions })}>
            <Icon size={16} aria-hidden className={cut === "oval" ? "mr-1.5 scale-x-75" : "mr-1.5"} />
            <span className="capitalize">{cut}</span>
          </button>;
        })}
      </div>
    </fieldset>
    <details className={styles.placementSettings}>
      <summary>Dimensions · {relative ? "Visual scale" : "Saved millimetres"}</summary>
      <div className="grid grid-cols-2 gap-2">
        {(["width", "length", "depth"] as const).filter((axis) => !isRound || axis !== "length").map((axis) => {
          const name = axis === "width" && isRound ? "Diameter" : axisNames[axis];
          const bounds = artisanCapabilities.dimensions;
          return <label key={axis} className="grid min-w-0 gap-1">{name}
            <input type="number" aria-label={name} min={relative ? bounds.min * 100 : undefined} max={relative ? bounds.max * 100 : undefined}
              step={relative ? bounds.step * 100 : undefined} readOnly={!relative} className="min-h-11 min-w-0 rounded-lg border border-ring-primary/25 bg-white/55 px-2"
              value={relative ? Number((dimensions[axis] * 100).toFixed(2)) : dimensions[axis]}
              onChange={(event) => {
                const value = Number(event.target.value) / 100;
                onStone({ ...stone, dimensions: { ...dimensions, [axis]: value,
                  ...(isRound && axis === "width" ? { length: value } : {}) } });
              }} />
          </label>;
        })}
      </div>
      <p className={styles.note}>{relative ? "Percentage of one model unit. Dimensions are illustrative." : "Editing physical dimensions requires verified calibration and options."}</p>
    </details>
    <details className={styles.placementSettings}>
      <summary>Setting · {artisanSettingLabels[setting]}</summary>
      <div className="grid gap-1">
        {settings.map(([id, label, note]) =>
          <StudioOption key={id} selected={id === setting} onSelect={() => onSetting(id)}>
            <span aria-hidden className={styles.settingSample} data-setting={id}><Diamond size={17} /></span>
            <span>{label}<small className="block font-normal">{note}</small></span>
          </StudioOption>)}
      </div>
      {setting === "flush" && <p role="status" className={styles.note}>Flush placement needs verified seat, wall thickness and clearance. You can save it as a preference.</p>}
    </details>
  </>;
}
