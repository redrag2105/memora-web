"use client";

import { AudioLines, Check, Fingerprint } from "lucide-react";
import { useId } from "react";
import { serviceNames } from "@/lib/catalog/signature-demo";
import type { EngravingOption } from "@/components/collection/product/engraving-controls";
import { StudioActionButton } from "./studio-action-row";
import styles from "./studio-engraving-services.module.css";

type Service = EngravingOption["service"];

export function StudioEngravingServices({ options, label, onSelect, single, issue, hydrated, studioNote }: {
  options: readonly EngravingOption[];
  onSelect: (service: Service, chosen: boolean, trigger: HTMLInputElement) => void;
  label: string;
  single: boolean;
  issue?: string;
  hydrated: boolean;
  studioNote?: string;
}) {
  const id = useId();
  const none = options.find(({ service }) => service === "NONE");

  return <fieldset className={styles.services} aria-describedby={issue}>
    <legend className="sr-only">{label}</legend>
    <div className={styles.list}>
      {options.filter(({ service }) => service !== "NONE").sort((a, b) => Number(b.service === "TEXT") - Number(a.service === "TEXT"))
        .map(({ service, selected, description, setupStatus, invalid, disabled, action }) => {
          if (service === "NONE") return null;
          const title = serviceNames[service];
          const details = `${id}-${service}`;
          return <article key={service} className={styles.service} data-selected={selected || undefined}>
            <label className={styles.choice}>
              <span className={styles.icon} aria-hidden="true">
                {service === "TEXT" ? "Aa" : service === "FINGERPRINT" ? <Fingerprint /> : <AudioLines />}
              </span>
              <span className={styles.copy}>
                <strong>{title}</strong>
                <span id={details}>{description}{setupStatus && <small>{setupStatus}</small>}</span>
              </span>
              <input className={styles.check} type={single ? "radio" : "checkbox"} name={single ? id : undefined}
                checked={selected} disabled={disabled || !hydrated} value={service} aria-label={title}
                aria-describedby={[details, invalid && issue].filter(Boolean).join(" ")} aria-invalid={invalid || undefined}
                data-signature-choice={service} onChange={(event) => onSelect(service, event.currentTarget.checked, event.currentTarget)} />
            </label>
            {selected && !disabled && action && <div className={styles.setup}>
              <StudioActionButton intent="secondary" disabled={!hydrated} aria-expanded={action.expanded}
                aria-label={`${action.label} ${title}`} data-signature-service={service}
                onClick={(event) => action.run(event.currentTarget)}>{action.label}</StudioActionButton>
            </div>}
          </article>;
        })}
    </div>
    {studioNote && <p className={styles.note}>{studioNote}</p>}
    {none && <label className={styles.none} data-selected={none.selected || undefined}>
      <input className="sr-only" type={single ? "radio" : "checkbox"} name={single ? id : undefined}
        checked={none.selected} disabled={!hydrated || none.disabled} value="NONE"
        data-signature-choice="NONE" onChange={(event) => {
          if (event.currentTarget.checked) onSelect("NONE", true, event.currentTarget);
        }} />
      {none.selected && <Check size={16} aria-hidden="true" />}
      {none.selected ? "No engraving selected" : "Continue without engraving"}
    </label>}
  </fieldset>;
}
