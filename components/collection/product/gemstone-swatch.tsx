import { Check, CircleSlash2 } from "lucide-react";
import type { CSSProperties } from "react";
import { gemstoneSwatchColor } from "@/lib/catalog/gemstone-preview";
import styles from "./preset-product.module.css";

export function StoneSwatch({ group, name, shape, color, selected, unavailable, issueId, onSelect, onReselect }: {
  group: string; name: string; shape?: string; color?: string; selected: boolean; unavailable?: boolean; issueId?: string; onSelect: () => void; onReselect?: () => void;
}) {
  const noStone = name === "No gemstone";
  const swatch = gemstoneSwatchColor(color);
  return <label className={styles.gemSwatch}>
    <input type="radio" className="sr-only" name={group} checked={selected} disabled={unavailable} aria-label={name}
      data-pdp-validation-control="" aria-describedby={issueId} onChange={onSelect} onClick={selected ? onReselect : undefined} />
    <span aria-hidden className={styles.gemWell}>
      {noStone ? <CircleSlash2 size={16} strokeWidth={1.4} /> : <span className={styles.gemFacet} data-shape={shape}
        style={{ "--gem-color": swatch ?? "#acb8c4" } as CSSProperties} />}
      {selected && <Check className={styles.gemChecked} size={13} />}
    </span>
    <span>{name}</span>
    {(shape || unavailable) && <small>{unavailable ? "Out of stock" : shape?.toLowerCase().replaceAll("_", " ")}</small>}
  </label>;
}
