"use client";

import Image from "next/image";
import { Check, CircleSlash } from "lucide-react";
import { useId, useSyncExternalStore, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { demoFonts, demoTextLimit, serviceNames } from "@/lib/catalog/signature-demo";
import type { EngravingService } from "@/lib/catalog/mf01-configuration";
import type { SurfaceEngraving } from "@/lib/design-geometry/surface-placements";
import { EngravingSelect } from "./engraving-select";
import { SignatureDemoAudio, DemoWaveform, type PreviewRecording } from "./signature-demo-audio";
import { soundwavePreviewStyle } from "@/lib/soundwave-audio";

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
  return <div className="grid gap-2 min-[420px]:grid-cols-2">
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
  disabled?: boolean;
  invalid?: boolean;
  action?: { label: string; expanded?: boolean; run: (trigger: HTMLButtonElement) => void };
};

export function EngravingSelection({ options, onSelect, single = false, label = "Engraving services", issue, studio = false, compact = false }: {
  studio?: boolean;
  compact?: boolean;
  options: readonly EngravingOption[];
  onSelect: (service: EngravingOption["service"], chosen: boolean, trigger: HTMLInputElement) => void;
  single?: boolean;
  label?: string;
  issue?: string;
}) {
  const name = useId();
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  return <fieldset className={cn("grid min-w-0", studio ? "gap-3" : "gap-2")} aria-describedby={issue}>
    <legend className="sr-only">{label}</legend>
    {!studio && !compact && <p className="mb-1 text-sm text-shop-muted">{single ? "Choose an engraving for your ring." : "Choose one or more engravings for your ring."}</p>}
    {options.map(({ service, selected, description, disabled, invalid, action }) => {
      const title = service === "NONE" ? "No engraving" : serviceNames[service];
      const descriptionId = description ? name + service : undefined;
      return <div key={service} className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)_auto] rounded-xl border transition-colors motion-reduce:transition-none",
        selected ? studio ? "border-ring-primary bg-ring-primary/5" : "border-ring-primary bg-(--luminous-solid-gold)/15" : "border-ring-primary/20 hover:border-ring-primary/50",
        (studio || compact) && "@container",
        compact && "rounded-lg")}>
        <label className={cn("relative flex min-w-0 items-center gap-2 px-2 py-2 sm:gap-3 sm:px-3", compact ? "min-h-14 py-1.5" : "min-h-16",
          disabled ? "opacity-60" : "cursor-pointer")}>
          <input type={single ? "radio" : "checkbox"} name={single ? name : undefined} className="peer sr-only"
            checked={selected} disabled={disabled || !hydrated} value={service} aria-label={title} data-pdp-validation-control="" data-signature-choice={service}
            aria-describedby={[descriptionId, invalid && issue].filter(Boolean).join(" ") || undefined} aria-invalid={invalid || undefined}
            onChange={(event) => onSelect(service, event.currentTarget.checked, event.currentTarget)} />
          <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center border peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2",
            single || studio ? "rounded-full" : "rounded-[4px]", selected ? "border-ring-primary bg-ring-primary text-white" : "border-ring-primary/50",
            studio && "absolute top-1.5 left-1.5 z-1 size-5 shadow-sm",
            studio && !selected && "bg-(--luminous-porcelain)")}>
            {selected && (single ? <span className="size-1.5 rounded-full bg-white" /> : <Check size={12} strokeWidth={3} />)}
          </span>
          <span className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-md bg-(--luminous-solid-gold)/20",
            studio ? "h-12 w-14 @[22rem]:h-14 @[22rem]:w-18" : compact ? "h-9 w-11" : "size-9 sm:size-11")} aria-hidden>
            {service === "NONE" ? <CircleSlash size={17} strokeWidth={1.5} />
              : <><Image src={artwork[service]} alt="" width={72} height={54} unoptimized className="size-full object-cover" />
                {service === "TEXT" && <span className={cn("absolute font-serif", studio ? "text-lg italic" : "text-xs")}>Aa</span>}</>}
          </span>
          <span className={cn("min-w-0 break-words", studio ? "text-base" : "text-sm")}><strong className="block font-semibold">{title}</strong>
            {description && <small id={descriptionId} className={cn("block leading-snug text-shop-muted", studio ? "mt-0.5 text-[.8125rem]" : "text-xs")}>{description}</small>}</span>
        </label>
        {action && <button type="button" disabled={!hydrated} aria-label={`${action.label} ${title}`} aria-expanded={action.expanded}
          data-signature-service={service}
          className={cn("me-1 min-h-11 self-center rounded-md px-2 font-semibold text-ring-primary hover:bg-ring-primary/8 focus-visible:outline-2 focus-visible:outline-offset-1 sm:me-2",
            studio ? "text-sm underline underline-offset-4 @max-[21rem]:col-span-full @max-[21rem]:justify-self-end"
              : compact ? "bg-ring-primary/5 text-xs underline underline-offset-4 @max-[16rem]:col-span-full @max-[16rem]:justify-self-end" : "text-xs")}
          onClick={(event) => action.run(event.currentTarget)}>{action.label}</button>}
      </div>;
    })}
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
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">Your engraving</label>
      {multiline ? <textarea {...field} rows={2} onChange={(event) => onText(event.currentTarget.value)} />
        : <input {...field} type="text" onChange={(event) => onText(event.currentTarget.value)} />}
      <div id={`${id}-count`} className="flex flex-wrap justify-between gap-2 text-xs text-shop-muted">
        {issue && <span role="status" className="text-customer-error">{issue}</span>}
        <span className="ms-auto tabular-nums">{count} / {demoTextLimit} characters</span>
      </div>
    </div>
    <fieldset className="grid grid-cols-2 gap-2">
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

export function SoundwaveEngravingFields({ method, recording, style, onMethod, onRecording, onBusy }: {
  method: "now" | "later"; recording?: PreviewRecording; style?: string;
  onMethod: (method: "now" | "later") => void; onRecording: (value?: PreviewRecording) => void; onBusy: (value: boolean) => void;
}) {
  const name = useId();
  return <>
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">Audio source</legend>
      <div className="grid gap-2">{(["now", "later"] as const).map((value) => <label key={value}
        className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-ring-primary/20 px-3 text-sm has-[:checked]:border-ring-primary has-[:checked]:bg-(--luminous-solid-gold)/15">
        <input type="radio" name={name} className="peer sr-only" checked={method === value} onChange={() => onMethod(value)} />
        <span aria-hidden className="grid size-4 shrink-0 place-items-center rounded-full border border-ring-primary/45 peer-checked:border-ring-primary peer-checked:bg-ring-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">
          {method === value && <span className="size-1.5 rounded-full bg-white" />}
        </span>
        {value === "now" ? "Prepare audio now" : "Record after first deposit"}
      </label>)}</div>
    </fieldset>
    {method === "now" && <>
      {recording && <figure className="grid justify-items-center rounded-lg bg-(--luminous-solid-gold)/20 p-3">
        <DemoWaveform envelope={recording.envelope} style={soundwavePreviewStyle(style)} />
        <figcaption className="text-center text-xs text-shop-muted">Waveform from your audio · Temporary preview</figcaption>
      </figure>}
      <SignatureDemoAudio recording={recording} onRecording={onRecording} onBusy={onBusy} />
      <p className="text-xs text-shop-muted">Audio stays in this tab. Add your authorized recording separately after the first deposit.</p>
    </>}
  </>;
}
