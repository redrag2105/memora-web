"use client";

import Image from "next/image";
import { ChevronDown, Gem, LockKeyhole, PencilLine, Ruler, Shapes, Sparkles } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { atelierTopics, type AtelierBrief } from "@/lib/catalog/atelier-brief";
import { AtelierPanel, AtelierShell, previewCanvas, previewFrame } from "./atelier-shell";

export function LockedPresetReference({ name, photos }: { name: string; photos: readonly string[] }) {
  const [missing, setMissing] = useState<string[]>([]);
  const available = photos.slice(0, 3).filter((src) => !missing.includes(src));
  return <details open className="group/reference rounded-xl border border-ring-primary/12 bg-(--luminous-porcelain)/55">
    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-bold [&::-webkit-details-marker]:hidden">
      Design reference <span className="flex items-center gap-1 text-xs font-medium text-(--luminous-muted)"><LockKeyhole size={12} aria-hidden /> Locked</span>
      <ChevronDown size={15} className="ml-auto transition-transform group-open/reference:rotate-180 motion-reduce:transition-none" aria-hidden />
    </summary>
    <div className="flex flex-wrap items-center gap-3 px-3 pb-3">
      {available.length > 0 && <ul className="flex flex-wrap gap-1.5">{available.map((src, index) =>
        <li key={src}><a href={src} target="_blank" rel="noreferrer" aria-label={`Open original catalog view ${index + 1} in a new tab`}
          className="block rounded-lg border border-ring-primary/10 bg-white">
          <Image src={src} unoptimized alt="" width={58} height={58} className="size-13 rounded-lg object-contain"
            onError={() => setMissing((previous) => [...previous, src])} />
        </a></li>)}</ul>}
      <div className="min-w-28 flex-1">
        <p className="text-sm font-semibold">{name}</p>
        <p className="text-xs text-(--luminous-muted)">{available.length ? "Original catalog imagery" : "See the original form in the Design Canvas."}</p>
      </div>
    </div>
  </details>;
}

const topicIcons = { engraving: PencilLine, shape: Shapes, stone: Gem, size: Ruler };

export function AtelierCreative({ brief, onChange, reference, disabled, hidden }: {
  brief: AtelierBrief; onChange: (brief: AtelierBrief) => void; reference?: { name: string; photos: readonly string[] };
  disabled?: boolean; hidden?: boolean;
}) {
  const prompt = useRef<HTMLTextAreaElement>(null);
  return <AtelierPanel mode="customize" title={reference ? "Refine your design" : "Describe your design"} headingId="atelier-creative-title" hidden={hidden} editorial>
    <div className="grid gap-4">
      {reference && <LockedPresetReference {...reference} />}
      <div aria-label="Design conversation" className="flex items-start gap-3 py-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-(--luminous-ocean) text-(--luminous-solid-gold)"><Sparkles size={17} aria-hidden /></span>
        <div className="space-y-1 text-sm leading-relaxed">
          <p className="font-semibold">{reference ? "What would you change about this ring?" : "What would you like your ring to express?"}</p>
          <p className="text-(--luminous-muted)">{reference ? "Use the original ring as a starting point and save the details you want to refine."
            : "Start with a shape, a memory, or a detail you want to carry with you."}</p>
        </div>
      </div>
      <div className="rounded-xl border border-(--luminous-ocean)/18 bg-(--luminous-porcelain) p-2 focus-within:border-(--luminous-ocean)/55 sm:p-3">
        {brief.customSize && <div className="flex flex-wrap items-center justify-between gap-2 px-2 text-xs text-(--luminous-muted)">
          <span>Requested MEMORA size {brief.customSize} · Requires a custom quote</span>
          <button type="button" className="min-h-11 underline underline-offset-4" disabled={disabled}
            onClick={() => onChange({ ...brief, customSize: undefined })}>Remove size request</button>
        </div>}
        <label htmlFor="atelier-prompt" className="sr-only">Design prompt</label>
        <textarea ref={prompt} id="atelier-prompt" value={brief.prompt} maxLength={1200} disabled={disabled}
          aria-describedby="atelier-prompt-status" onChange={(event) => onChange({ ...brief, prompt: event.target.value })}
          rows={4} className="block w-full resize-y rounded-lg bg-transparent px-2 py-1 text-base leading-relaxed focus-visible:outline-ring-primary"
          placeholder={brief.topic ? `Describe your preference for ${atelierTopics[brief.topic].toLowerCase()}…` : "Describe the details you have in mind…"} />
        <p id="atelier-prompt-status" className="mt-2 border-t border-ring-primary/10 px-2 pt-2 text-xs leading-relaxed text-(--luminous-muted)">Private draft on this device. AI conversation and uploads aren’t available yet.</p>
      </div>
      <div role="group" aria-label="Design topics" className="grid grid-cols-2 gap-1.5">
        {(Object.entries(atelierTopics) as [NonNullable<AtelierBrief["topic"]>, string][]).map(([key, label]) => {
          const Icon = topicIcons[key];
          return (
          <button key={key} type="button" disabled={disabled} aria-pressed={brief.topic === key}
            className="flex min-h-11 items-center gap-1.5 rounded-lg border border-ring-primary/13 px-2.5 text-left text-xs font-semibold transition-colors hover:bg-white aria-pressed:border-ring-primary aria-pressed:bg-(--luminous-glacier) motion-reduce:transition-none"
            onClick={() => { onChange({ ...brief, topic: brief.topic === key ? undefined : key }); prompt.current?.focus({ preventScroll: true }); }}><Icon size={15} aria-hidden />{label}</button>);
        })}
      </div>
    </div>
  </AtelierPanel>;
}

export function AtelierDesignBrief({ summary, highlights, fields, onEdit }: {
  summary?: string; highlights?: { label: string; value?: ReactNode; edit?: () => void }[];
  fields: { label: string; value?: ReactNode; edit?: () => void }[]; onEdit?: () => void;
}) {
  return <div className="mt-3 grid min-w-0 gap-2">
    {highlights && <dl className="grid grid-cols-2 divide-ring-primary/10 rounded-xl border border-ring-primary/12 bg-white/64 px-1 py-1.5 sm:grid-cols-4 sm:divide-x">
      {highlights.map(({ label, value, edit }) => <div key={label} className="min-w-0 px-1.5">
        <dt className="sr-only">{label}</dt><dd>{edit ? <button type="button" className="min-h-11 w-full rounded-md px-1.5 text-left hover:bg-(--luminous-glacier)/55"
          onClick={edit} aria-label={`Edit ${label.toLowerCase()}`}>
          <span className="block text-xs text-(--luminous-muted)">{label}</span><span className="block wrap-anywhere text-sm font-bold">{value || "Unspecified"}</span>
        </button> : <div className="min-h-11 px-1.5 py-1"><span className="block text-xs text-(--luminous-muted)">{label}</span><span className="block wrap-anywhere text-sm font-bold">{value || "Unspecified"}</span></div>}</dd>
      </div>)}
    </dl>}
    <details className="group/brief min-w-0 rounded-xl border border-ring-primary/12 bg-white/64">
    <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 [&::-webkit-details-marker]:hidden">
      <span><span className="block text-sm font-bold">Design brief</span>{summary && <span className="mt-0.5 block text-xs text-(--luminous-muted)">{summary}</span>}</span>
      <ChevronDown size={17} className="shrink-0 transition-transform group-open/brief:rotate-180 motion-reduce:transition-none" aria-hidden />
    </summary>
    <div className="border-t border-ring-primary/10 px-4 pt-1 pb-3">
      <dl className="divide-y divide-ring-primary/9">
        {fields.map(({ label, value, edit }) => <div key={label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] items-baseline gap-2 py-2 text-sm">
          <dt className="text-(--luminous-muted)">{label}</dt>
          <dd className="min-w-0 wrap-anywhere whitespace-pre-wrap">{value || "Unspecified"}</dd>
          {edit && <button type="button" className="min-h-11 px-1 text-xs font-bold underline-offset-4 hover:underline" onClick={edit} aria-label={`Edit ${label.toLowerCase()}`}>Edit</button>}
        </div>)}
      </dl>
      {onEdit && <button type="button" className="min-h-11 text-sm font-bold underline-offset-4 hover:underline" onClick={onEdit}>Edit design brief</button>}
    </div>
    </details>
  </div>;
}

export function EmptyAtelierCanvas() {
  return <figure aria-label="Design Canvas" className={previewFrame}>
    <div className={`${previewCanvas} grid min-h-64 place-items-center px-5 py-8 text-center`}>
      <div className="max-w-80">
        <div className="mx-auto mb-5 grid size-18 place-items-center rounded-full border border-(--luminous-solid-gold)/55 text-(--luminous-solid-gold) ring-8 ring-white/4 md:mb-7 md:size-25">
          <Sparkles size={27} strokeWidth={1.2} aria-hidden />
        </div>
        <h2 className="text-lg font-semibold sm:text-xl">Your design canvas</h2>
        <p className="mt-2 text-sm leading-relaxed text-(--luminous-glacier)">Start with a brief. A 3D preview will be available once there is a design to visualize.</p>
      </div>
    </div>
  </figure>;
}

export function OriginalDesignLoading({ message = "Opening your design…", children }: { message?: string; children?: ReactNode }) {
  return <AtelierShell loading back={{ href: "/design", label: "Studio entry" }} context={<div className="border-b border-ring-primary/12 py-5">
    <p role={children ? "alert" : "status"} className="text-sm font-semibold">{message}</p>{children}
  </div>}>
    <EmptyAtelierCanvas /><AtelierPanel title="Design workspace"><div aria-hidden className="h-28 rounded-xl bg-(--luminous-glacier)/55" /></AtelierPanel>
  </AtelierShell>;
}
