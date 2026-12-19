"use client";

import Image from "next/image";
import { ChevronDown, LockKeyhole } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AtelierPanel, AtelierShell, previewFrame } from "./atelier-shell";
import { atelierInspiration, type AtelierInspirationId } from "@/lib/catalog/atelier-creative-state";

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
        <li key={src}><Dialog><DialogTrigger asChild><button type="button" aria-label={`Enlarge original catalog view ${index + 1}`}
          className="block rounded-lg border border-ring-primary/10 bg-white">
          <Image src={src} unoptimized alt="" width={58} height={58} className="size-13 rounded-lg object-contain"
            onError={() => setMissing((previous) => [...previous, src])} />
        </button></DialogTrigger><DialogContent appearance="customer" className="max-w-xl">
          <DialogTitle>Original catalog reference</DialogTitle><DialogDescription>{name}</DialogDescription>
          <Image src={src} unoptimized alt={`${name}, catalog view ${index + 1}`} width={720} height={720} className="max-h-[65dvh] w-full object-contain" />
        </DialogContent></Dialog></li>)}</ul>}
      <div className="min-w-28 flex-1">
        <p className="text-sm font-semibold">{name}</p>
        <p className="text-xs text-(--luminous-muted)">{available.length ? "Original catalog imagery" : "See the original form in the Design Canvas."}</p>
      </div>
    </div>
  </details>;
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
    <details id="atelier-design-brief" className="group/brief min-w-0 rounded-xl border border-ring-primary/12 bg-white/64">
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

export function EmptyAtelierCanvas({ selected = [], onInspire }: { selected?: readonly AtelierInspirationId[]; onInspire?: (id: AtelierInspirationId) => void }) {
  return <figure aria-label="Design Canvas" className={previewFrame}>
    <figcaption className="px-4 pt-4 sm:px-6 sm:pt-6"><h2 className="text-2xl font-medium sm:text-3xl" data-atelier-editorial>Your inspiration canvas</h2>
      <p className="mt-1 text-sm text-(--luminous-glacier)">Choose catalog examples to reference in your next note.</p></figcaption>
    <ul className="grid grid-cols-3 gap-1.5 px-3 pt-2 pb-4 sm:gap-3 sm:p-6">{(Object.keys(atelierInspiration) as AtelierInspirationId[]).map((id) => {
      const { name, image } = atelierInspiration[id];
      return (
      <li key={image} className="min-w-0 rounded-xl bg-white/5">
        <button type="button" disabled={!onInspire} onClick={() => onInspire?.(id)} aria-pressed={selected.includes(id)}
          className="h-full w-full rounded-xl border border-transparent pb-2 text-xs font-semibold transition-colors hover:bg-white/12 aria-pressed:border-(--luminous-solid-gold) aria-pressed:bg-white/12 motion-reduce:transition-none sm:text-sm">
          <Image src={`/showcase/atelier/${image}.webp`} alt="" width={360} height={360} unoptimized className="aspect-square w-full object-contain" />
          <span className="block px-1">{name}{selected.includes(id) && <span aria-hidden> ✓</span>}</span>
        </button>
      </li>);
    })}</ul>
  </figure>;
}

export function OriginalDesignLoading({ message = "Opening your design…", children }: { message?: string; children?: ReactNode }) {
  return <AtelierShell loading back={{ href: "/design", label: "Studio entry" }} context={<div className="border-b border-ring-primary/12 py-5">
    <p role={children ? "alert" : "status"} className="text-sm font-semibold">{message}</p>{children}
  </div>}>
    <EmptyAtelierCanvas /><AtelierPanel title="Design workspace"><div aria-hidden className="h-28 rounded-xl bg-(--luminous-glacier)/55" /></AtelierPanel>
  </AtelierShell>;
}
