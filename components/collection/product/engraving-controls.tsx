"use client";

import { Button } from "@/components/ui/button";

import Image from "next/image";
import { Check } from "lucide-react";
import { useId, useSyncExternalStore, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { demoFonts, demoTextLimit, serviceNames } from "@/lib/catalog/signature-demo";
import type { EngravingService } from "@/lib/catalog/mf01-configuration";
import type { SurfaceEngraving } from "@/lib/design-geometry/surface-placements";
import { EngravingSelect } from "./engraving-select";
import { SignatureDemoAudio, DemoWaveform, type PreviewRecording } from "./signature-demo-audio";
import { soundwavePreviewStyle } from "@/lib/soundwave-audio";
import { StudioEngravingServices } from "@/components/shop/designer/editorial/studio-engraving-services";

const artwork = {
  TEXT: "/showcase/atelier/mark-blank.webp",
  FINGERPRINT: "/showcase/atelier/mark-fingerprint.webp",
  SOUNDWAVE: "/showcase/atelier/mark-soundwave.webp",
};

export const atelierCheck = "size-4 shrink-0 cursor-pointer accent-ring-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary";
const engravingField = "min-h-11 w-full min-w-0 rounded-lg border border-ring-primary/25 bg-(--luminous-porcelain) px-3 py-2 text-base text-ring-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary sm:text-sm";
const subscribeToHydration = () => () => undefined;
const hands = [{ value: "capture", name: "Choose at capture" }, { value: "left", name: "Left" }, { value: "right", name: "Right" }] as const;
const fingers = [{ value: "capture", name: "Choose at capture" }, { value: "thumb", name: "Thumb" },
  { value: "index", name: "Index" }, { value: "middle", name: "Middle" }, { value: "ring", name: "Ring" },
  { value: "little", name: "Little" }] as const;
type FingerprintPreference = SurfaceEngraving["fingerprintPreference"];

export function FingerprintPreferenceFields({ value, onChange }: {
  value: FingerprintPreference; onChange: (preference: FingerprintPreference) => void;
}) {
  return <div data-engraving-preferences="" className="grid gap-2 min-[420px]:grid-cols-2">
    <EngravingSelect label="Hand preference" value={value?.hand ?? "capture"} options={hands}
      onChange={(hand) => onChange({ ...value, hand: hand === "capture" ? undefined : hand })} />
    <EngravingSelect label="Finger preference" value={value?.finger ?? "capture"} options={fingers}
      onChange={(finger) => onChange({ ...value, finger: finger === "capture" ? undefined : finger })} />
  </div>;
}

export type EngravingOption = {
  service: EngravingService | "NONE";
  selected: boolean;
  description?: ReactNode;
  setupStatus?: string;
  disabled?: boolean;
  invalid?: boolean;
  action?: { label: string; expanded?: boolean; run: (trigger: HTMLButtonElement) => void };
};

export function EngravingSelection({ options, onSelect, single = false, label = "Engraving services", issue, studioList = false, studioNote }: {
  options: readonly EngravingOption[];
  onSelect: (service: EngravingOption["service"], chosen: boolean, trigger: HTMLInputElement) => void;
  single?: boolean;
  label?: string;
  issue?: string;
  studioList?: boolean;
  studioNote?: string;
}) {
  const name = useId();
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  if (studioList) return <StudioEngravingServices {...{ options, onSelect, single, label, issue, hydrated, studioNote }} />;
  const setup = options.filter(({ selected, disabled, action }) => selected && !disabled && action);
  return <fieldset data-engraving-selection="" className="grid min-w-0 gap-2.5 @container" aria-describedby={issue}>
    <legend className="sr-only">{label}</legend>
    <div className="grid auto-rows-fr gap-2.5 @min-[18rem]:grid-cols-2">
    {options.map(({ service, selected, description, disabled, invalid }) => {
      const title = service === "NONE" ? "No engraving" : serviceNames[service];
      const descriptionId = description ? name + service : undefined;
      const card = cn("rounded-xl border transition-colors motion-reduce:transition-none",
        selected ? "border-(--luminous-ocean) bg-(--luminous-solid-gold)/15" : "border-ring-primary/20 bg-(--luminous-porcelain)");
      const choice = <label key={service} className={cn(
        "relative flex min-h-[4.625rem] min-w-0 items-center gap-2.5 px-2.5 py-2.5 has-[:focus-visible:not([data-escape-focus])]:rounded-xl has-[:focus-visible:not([data-escape-focus])]:outline-2 has-[:focus-visible:not([data-escape-focus])]:outline-offset-2 has-[:focus-visible:not([data-escape-focus])]:outline-(--luminous-lapis)",
        card,
        disabled ? "opacity-60" : "cursor-pointer hover:border-ring-primary/60")}>
          <input type={single ? "radio" : "checkbox"} name={single ? name : undefined} className="peer sr-only"
            checked={selected} disabled={disabled || !hydrated} value={service} aria-label={title} data-pdp-validation-control="" data-signature-choice={service}
            aria-describedby={[descriptionId, invalid && issue].filter(Boolean).join(" ") || undefined} aria-invalid={invalid || undefined}
            onChange={(event) => onSelect(service, event.currentTarget.checked, event.currentTarget)} />
          <span className="relative grid size-11 shrink-0 place-items-center rounded-md bg-(--luminous-solid-gold)/15 @min-[27rem]:size-14" aria-hidden>
            <Image src={artwork[service === "NONE" ? "TEXT" : service]} alt="" width={72} height={54}
              sizes="(min-width: 960px) 56px, 44px" className="size-full rounded-md object-contain" />
            {service === "TEXT" && <span className="absolute font-serif text-sm italic">Aa</span>}
            {selected && <span className="absolute -end-1 -bottom-1 grid size-4 place-items-center rounded-full bg-(--luminous-ocean) text-white">
              <Check size={11} strokeWidth={2.5} />
            </span>}
          </span>
          <span className="min-w-0 text-sm leading-tight [overflow-wrap:anywhere]"><strong className="block font-semibold">{title}</strong>
            {description && <small id={descriptionId} className="mt-1 block text-[.8125rem] leading-snug text-shop-muted">{description}</small>}</span>
        </label>;
      return choice;
    })}
    </div>
    {setup.length > 0 && <ul aria-label="Engraving setup" className="grid divide-y divide-ring-primary/10 border-t border-ring-primary/15">
      {setup.map(({ service, setupStatus, action }) => {
        if (service === "NONE" || !action) return null;
        const title = serviceNames[service];
        return <li key={service} className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 py-1">
          {setupStatus && <span className="min-w-0 text-[.8125rem] leading-snug text-shop-muted">
            {setup.length > 1 && <strong className="block text-ring-primary">{title}</strong>}{setupStatus}
          </span>}
          <button type="button" disabled={!hydrated} aria-expanded={action.expanded} data-signature-service={service}
            className={engravingAction}
            onClick={(event) => action.run(event.currentTarget)}>{action.label} {title}</button>
        </li>;
      })}
    </ul>}
  </fieldset>;
}

const engravingAction = "ms-auto min-h-11 rounded-md px-2 text-sm font-semibold text-ring-primary underline underline-offset-4 hover:bg-ring-primary/8 focus-visible:outline-2 focus-visible:outline-offset-1";

export function EngravingPlacementChoices<Value extends string>({ label, options, value, onChange, issue, compact, showCheck = !compact }: {
  label: string; options: readonly { value: Value; label: string }[]; value: Value; onChange: (value: Value) => void; issue?: string;
  compact?: boolean;
  showCheck?: boolean;
}) {
  const id = useId();
  return <fieldset data-engraving-placement="" className="min-w-0" aria-describedby={issue ? id : undefined}>
    <legend className="mb-2 text-sm font-semibold">{label}</legend>
    <div className={compact ? "grid auto-rows-fr grid-cols-2 gap-2" : "flex flex-wrap gap-2"}>
      {options.map((option) => <label key={option.value} className={cn("relative flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-ring-primary/25 px-2 py-1 text-center text-sm transition-colors hover:border-ring-primary/65 has-[:checked]:border-(--luminous-ocean) has-[:checked]:bg-(--luminous-solid-gold)/15 has-[:focus-visible:not([data-escape-focus])]:outline-2 has-[:focus-visible:not([data-escape-focus])]:outline-offset-2 motion-reduce:transition-none",
        compact ? "min-w-0 font-medium" : "min-w-24 flex-1")}>
        <input type="radio" name={id} checked={value === option.value} className="sr-only"
          aria-invalid={value === option.value && Boolean(issue) || undefined} onChange={() => onChange(option.value)} />
        {showCheck && <Check aria-hidden size={14} className={cn("shrink-0", value !== option.value && "invisible")} />}
        <span>{option.label}</span>
      </label>)}
    </div>
    {issue && <p id={id} data-studio-danger="" className="mt-2 text-xs text-customer-error" role="status">{issue}</p>}
  </fieldset>;
}

export function TextEngravingFields({ value, font, count, issue, valid, multiline, onText, onFont }: {
  value: string; font: keyof typeof demoFonts; count: number; issue?: string; valid: boolean; multiline?: boolean;
  onText: (text: string) => void; onFont: (font: keyof typeof demoFonts) => void;
}) {
  const id = useId();
  const field = { id, className: engravingField, value, "aria-label": "Engraving text", "aria-describedby": `${id}-count`,
    "aria-invalid": Boolean(issue), autoComplete: "off", spellCheck: false };
  return <>
    <div data-engraving-text-field="" className="grid min-w-0 gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">Your engraving</label>
      {multiline ? <textarea {...field} rows={2} onChange={(event) => onText(event.currentTarget.value)} />
        : <input {...field} type="text" onChange={(event) => onText(event.currentTarget.value)} />}
      <div id={`${id}-count`} className="flex flex-wrap justify-between gap-2 text-xs text-shop-muted">
        {issue && <span role="status" data-studio-danger="" className="text-customer-error">{issue}</span>}
        <span className="ms-auto tabular-nums">{count} / {demoTextLimit} characters</span>
      </div>
    </div>
    <fieldset data-engraving-typeface="" className="grid min-w-0 grid-cols-2 gap-2">
      <legend className="mb-2 text-sm font-semibold">Typography</legend>
      {(Object.entries(demoFonts) as [keyof typeof demoFonts, string][]).map(([type, label]) => <button
        key={type} type="button" aria-pressed={font === type} aria-label={label} onClick={() => onFont(type)}
        className="grid min-h-16 place-content-center gap-1 rounded-lg border border-ring-primary/20 px-1 text-xs aria-pressed:border-ring-primary aria-pressed:bg-(--luminous-solid-gold)/15 focus-visible:outline-2 focus-visible:outline-offset-2">
        <span className={cn("text-xl", type === "serif" ? "font-serif" : "font-sans")} aria-hidden>Thương</span>{label}
      </button>)}
    </fieldset>
    {valid && <figure className="rounded-lg bg-(--luminous-solid-gold)/20 p-3">
      <figcaption className="text-xs text-shop-muted">Lettering preview</figcaption>
      <p className={cn("mt-1 whitespace-pre-wrap break-words text-xl", font === "serif" ? "font-serif" : "font-sans")} dir="auto">{value}</p>
    </figure>}
  </>;
}

export function SoundwaveEngravingFields({ method, recording, style, onMethod, onRecording, onBusy, studio = false, allowLocalAudioPreview = false }: {
  method: "now" | "later"; recording?: PreviewRecording; style?: string;
  onMethod: (method: "now" | "later") => void; onRecording: (value?: PreviewRecording) => void; onBusy: (value: boolean) => void;
  studio?: boolean;
  allowLocalAudioPreview?: boolean;
}) {
  const name = useId();
  if (!allowLocalAudioPreview) return <div className="grid justify-items-start gap-2 text-sm text-customer-muted">
    <p>{method === "now" ? "The previous audio was temporary and can’t be used in Studio."
      : "This sample shows placement only. Your final recording must be attached in Studio before ordering."}</p>
    {method === "now" && <Button type="button" variant="customer-secondary" size="customer" onClick={() => {
      onRecording(undefined);
      onMethod("later");
    }}>Use sample waveform</Button>}
  </div>;
  return <>
    {studio ? <EngravingPlacementChoices label="Audio source" value={method} showCheck={false}
      options={[{ value: "now", label: "Prepare audio now" }, { value: "later", label: "Preview a sample" }]}
      onChange={onMethod} />
    :
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">Audio source</legend>
      <div className="grid gap-2">{(["now", "later"] as const).map((value) => <label key={value}
        className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-ring-primary/20 px-3 text-sm has-[:checked]:border-ring-primary has-[:checked]:bg-(--luminous-solid-gold)/15">
        <input type="radio" name={name} className="peer sr-only" checked={method === value} onChange={() => onMethod(value)} />
        <span aria-hidden className="grid size-4 shrink-0 place-items-center rounded-full border border-ring-primary/45 peer-checked:border-ring-primary peer-checked:bg-ring-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">
          {method === value && <span className="size-1.5 rounded-full bg-white" />}
        </span>
        {value === "now" ? "Prepare audio now" : "Preview a sample"}
      </label>)}</div>
    </fieldset>}
    {method === "now" && <>
      {recording && <figure className="grid justify-items-center rounded-lg bg-(--luminous-solid-gold)/20 p-3">
        <DemoWaveform envelope={recording.envelope} style={soundwavePreviewStyle(style)} />
        {!studio && <figcaption className="text-center text-xs text-shop-muted">Waveform from your audio · Temporary preview</figcaption>}
      </figure>}
      <SignatureDemoAudio studio={studio} recording={recording} onRecording={onRecording} onBusy={onBusy} />
      {!studio && <p className="text-xs text-shop-muted">Audio stays in this tab. Attach the final recording in Studio before ordering.</p>}
    </>}
  </>;
}
