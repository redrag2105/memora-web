import Image from "next/image";
import { Check, CircleSlash2 } from "lucide-react";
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

export function StoneSwatch({ group, name, shape, color, selected, unavailable, unavailableLabel = "Out of stock", issueId, onSelect, onReselect }: {
  group: string; name: string; shape?: string; color?: string; selected: boolean; unavailable?: boolean; unavailableLabel?: string;
  issueId?: string; onSelect: () => void; onReselect?: () => void;
}) {
  const noStone = name === "No gemstone";
  const swatch = gemstoneSwatchColor(color);
  const artwork = !noStone && sampleArtwork(name, color);
  return <label className={styles.gemSwatch}>
    <input type="radio" className="sr-only" name={group} checked={selected} disabled={unavailable} aria-label={name}
      data-pdp-validation-control="" aria-describedby={issueId} onChange={onSelect} onClick={selected ? onReselect : undefined} />
    <span aria-hidden className={styles.gemWell}>
      {noStone ? <CircleSlash2 size={16} strokeWidth={1.4} /> : artwork
        ? <Image src={artwork} alt="" width={40} height={40} sizes="40px" className="size-full rounded-full object-cover" />
        : <span className={styles.gemFacet} data-shape={shape} data-color={swatch} />}
      {selected && <Check className={styles.gemChecked} size={13} />}
    </span>
    <span>{name}</span>
    {(shape || unavailable) && <small>{unavailable ? unavailableLabel : shape?.toLowerCase().replaceAll("_", " ")}</small>}
  </label>;
}
