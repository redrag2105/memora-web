import Image from "next/image";
import { CircleSlash2 } from "lucide-react";
import { artisanCapabilities } from "@/lib/catalog/artisan-options";
import { gemstoneSwatchColor } from "@/lib/catalog/gemstone-preview";
import styles from "./preset-product.module.css";

function sampleArtwork(name: string, color?: string) {
  const title = name.toLowerCase();
  const neutral = !color || /^(?:[D-J]|CLEAR|WHITE|COLORLESS)$/.test(color);
  const sample = /\b(?:cz|cubic zirconia)\b/.test(title) && neutral ? "cz"
    : /\bmoissanite\b/.test(title) && neutral ? "moissanite"
      : /\bemerald\b/.test(title) && (color === "GREEN" || (!color && !/\bcut\b/.test(title))) ? "emerald"
        : /\bruby\b/.test(title) && (!color || /^(?:PINK|RED)$/.test(color)) ? "ruby"
          : /\bsapphire\b/.test(title) && (/BLUE$/.test(color ?? "") || (!color && /\bblue\b/.test(title))) ? "sapphire" : undefined;
  return artisanCapabilities.gems.find(({ id }) => id === sample)?.artwork;
}

export function stoneLabel(name: string, shape?: string) {
  const weight = /\s+(\d+(?:[.,]\d+)?)\s*(?:ct\.?|carats?)$/i.exec(name.trim());
  const stem = (weight ? name.trim().slice(0, weight.index) : name.trim()).replace(/[·,–-]\s*$/, "").trimEnd();
  const shapeText = shape?.toLowerCase().replaceAll("_", " ").trim();
  const withoutCut = stem.replace(/\s+cut$/i, "");
  const title = shapeText && withoutCut.toLowerCase().endsWith(` ${shapeText}`)
    ? withoutCut.slice(0, -(shapeText.length + 1)).replace(/[·,–-]\s*$/, "").trimEnd() : stem;
  const cut = shapeText && shapeText[0].toUpperCase() + shapeText.slice(1);
  return { title: title || name, detail: [cut, weight && `${weight[1]} ct`].filter(Boolean).join(" · ") };
}

export function StoneSwatchArtwork({ name, shape, color }: { name: string; shape?: string; color?: string }) {
  const noStone = name === "No gemstone";
  const artwork = !noStone && sampleArtwork(name, color);
  return <span aria-hidden className={styles.gemWell}>
    {noStone ? <CircleSlash2 size={16} strokeWidth={1.4} /> : artwork
      ? <Image src={artwork} alt="" width={44} height={44} sizes="44px" className="size-full rounded-full object-cover" />
      : <span className={styles.gemFacet} data-shape={shape} data-color={gemstoneSwatchColor(color)} />}
  </span>;
}

export function StoneSwatch({ group, name, shape, color, selected, unavailable, unavailableLabel = "Out of stock", issueId, onSelect, onReselect }: {
  group: string; name: string; shape?: string; color?: string; selected: boolean; unavailable?: boolean; unavailableLabel?: string;
  issueId?: string; onSelect: () => void; onReselect?: () => void;
}) {
  const { title, detail } = stoneLabel(name, shape);
  const subtitle = unavailable ? unavailableLabel : detail;
  return <label className={styles.gemSwatch}>
    <input type="radio" className="sr-only" name={group} checked={selected} disabled={unavailable}
      aria-label={[title, detail, unavailable && unavailableLabel].filter(Boolean).join(" · ")}
      data-pdp-validation-control="" aria-describedby={issueId} onChange={onSelect} onClick={selected ? onReselect : undefined} />
    <StoneSwatchArtwork name={name} shape={shape} color={color} />
    <span>{title}</span>
    {subtitle && <small>{subtitle}</small>}
  </label>;
}
