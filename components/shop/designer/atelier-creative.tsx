"use client";

import Image from "next/image";
import { ChevronDown, LockKeyhole } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AtelierHeader } from "./atelier-shell";
import { StudioProgress } from "./editorial/studio-navigation";
import { StudioScene, StudioShell } from "./studio/studio-shell";
import { Skeleton } from "@/components/ui/skeleton";
import dialogue from "./studio-shape-dialogue.module.css";
import { originalStudioSteps } from "@/lib/catalog/original-shape-session";
import { atelierInspiration, type AtelierInspirationId } from "@/lib/catalog/atelier-creative-state";
import styles from "./ivory-atelier.module.css";
import creation from "./ivory-creation.module.css";

export function LockedPresetReference({ name, photos }: { name: string; photos: readonly string[] }) {
  const [missing, setMissing] = useState<string[]>([]);
  const available = photos.slice(0, 3).filter((src) => !missing.includes(src));
  return <details open className="group/reference border-b border-ring-primary/14">
    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-bold [&::-webkit-details-marker]:hidden">
      <LockKeyhole size={14} aria-hidden className="text-(--luminous-muted)" /> Original preset <span className="text-xs font-medium text-(--luminous-muted)">Locked reference</span>
      <ChevronDown size={15} className="ml-auto transition-transform group-open/reference:rotate-180 motion-reduce:transition-none" aria-hidden />
    </summary>
    <div className="flex flex-wrap items-center gap-3 pb-2.5">
      {available.length > 0 && <ul className="flex flex-wrap gap-1.5">{available.map((src, index) =>
        <li key={src}><Dialog><DialogTrigger asChild><button type="button" aria-label={`Enlarge original catalog view ${index + 1}`}
          className="block overflow-hidden rounded-full bg-white/80 ring-1 ring-ring-primary/12 transition-colors hover:ring-ring-primary/45 motion-reduce:transition-none">
          <Image src={src} unoptimized alt="" width={48} height={48} className="size-11 object-contain"
            onError={() => setMissing((previous) => [...previous, src])} />
        </button></DialogTrigger><DialogContent appearance="luminous" layout="media">
          <DialogTitle>Original catalog reference</DialogTitle><DialogDescription>{name}</DialogDescription>
          <Image src={src} unoptimized alt={`${name}, catalog view ${index + 1}`} width={720} height={720} className="max-h-[65dvh] w-full object-contain" />
        </DialogContent></Dialog></li>)}</ul>}
      <div className="min-w-28 flex-1">
        <p className="text-xs font-semibold text-(--luminous-muted)">{name}</p>
        {!available.length && <p className="mt-1 text-xs text-(--luminous-muted)">See the catalog form in the Design Canvas.</p>}
      </div>
    </div>
  </details>;
}

export function AtelierDesignBrief({ summary, fields, onEdit, price }: {
  summary?: string;
  fields: { label: string; value?: ReactNode; edit?: () => void; source?: string; revision?: string }[]; onEdit?: () => void;
  price?: ReactNode;
}) {
  return <div className={`mt-3 grid min-w-0 gap-2 ${styles.folio}`}>
    {price}
    <details id="atelier-design-brief" className="group/brief min-w-0 rounded-xl border border-ring-primary/12 bg-[var(--studio-field,rgb(255_255_255_/_0.64))]">
    <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 [&::-webkit-details-marker]:hidden">
      <span><span className="block text-sm font-bold">Design Folio</span>{summary && <span className="mt-0.5 block text-xs text-(--luminous-muted)">{summary}</span>}</span>
      <ChevronDown size={17} className="shrink-0 transition-transform group-open/brief:rotate-180 motion-reduce:transition-none" aria-hidden />
    </summary>
    <div className="border-t border-ring-primary/10 px-4 pt-1 pb-3">
      <dl className="divide-y divide-ring-primary/9">
        {fields.map(({ label, value, edit, source, revision }) => <div key={`${label}:${revision ?? ""}`} data-changed={revision || undefined}
          className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] items-baseline gap-2 py-2 text-sm">
          <dt className="text-(--luminous-muted)">{label}</dt>
          <dd className="min-w-0"><span className={styles.folioValue}>{value || "Undecided"}</span>{source && <span className={styles.folioSource}>{source}</span>}</dd>
          {edit && <button type="button" className="min-h-11 px-1 text-xs font-bold underline-offset-4 hover:underline" onClick={edit} aria-label={`Edit ${label.toLowerCase()}`}>Edit</button>}
        </div>)}
      </dl>
      {onEdit && <button type="button" className="min-h-11 text-sm font-bold underline-offset-4 hover:underline" onClick={onEdit}>Edit design brief</button>}
    </div>
    </details>
  </div>;
}

export function AtelierInspiration({ selected, onInspire }: {
  selected: readonly AtelierInspirationId[]; onInspire: (id: AtelierInspirationId) => void;
}) {
  return <details className={creation.inspiration}>
    <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold">Explore inspiration
      <ChevronDown size={15} aria-hidden />
    </summary>
    <ul className="grid grid-cols-3 gap-2 pb-3">{(Object.keys(atelierInspiration) as AtelierInspirationId[]).map((id) => {
      const { name, image } = atelierInspiration[id];
      return <li key={id} className="min-w-0 rounded-xl border border-ring-primary/10 bg-white/50">
        <button type="button" onClick={() => onInspire(id)} aria-pressed={selected.includes(id)}
          className="h-full w-full rounded-xl border border-transparent pb-2 text-xs font-semibold hover:bg-white aria-pressed:border-(--luminous-ocean) aria-pressed:bg-white">
          <Image src={`/showcase/atelier/${image}.webp`} alt="" width={360} height={360} unoptimized className="aspect-square w-full object-contain" />
          <span className="block px-1">{name}{selected.includes(id) && <span aria-hidden> ✓</span>}</span>
        </button>
      </li>;
    })}</ul>
  </details>;
}

export const shapeRulerLabels = { shape: "Shape", material: "Metal", gemstone: "Stones", size: "Size", package: "Engrave", ready: "Review" };

export function OriginalDesignLoading({ message = "Opening your design…", children }: { message?: string; children?: ReactNode }) {
  const failed = Boolean(children);
  return <StudioShell data-luminous-atelier="" data-atelier-scene="creation" data-route-loading={failed ? undefined : "studio-original"} className={creation.root}
    header={<AtelierHeader back={{ href: "/design", label: "Studio entry" }} designTitle={<Skeleton className="h-5 w-[min(23vw,14rem)]" />} loading />}
    progress={<StudioProgress architectural variant="workbench" current="shape" steps={originalStudioSteps} mobileLabels={shapeRulerLabels} />}>
    <StudioScene scene="dialogue">
      <div className={dialogue.scene}>
        <div className={dialogue.introduction}>
          {!failed && <Skeleton className="mb-5 h-14 w-4/5" />}
          <p role={failed ? "alert" : "status"} className={failed ? "text-base font-semibold" : "sr-only"}>{message}</p>
        </div>
        <div className={dialogue.dock}>{children || <>
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="mt-4 h-10 w-1/3 rounded-full" />
        </>}</div>
      </div>
    </StudioScene>
  </StudioShell>;
}
