"use client";

import Image from "next/image";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { atelierInspiration, type AtelierAttachment, type AtelierInspirationId } from "@/lib/catalog/atelier-creative-state";
import { readAtelierReference } from "@/lib/catalog/atelier-reference-storage";

const chip = "flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-ring-primary/12 bg-white/60 px-2 py-1";

export function AtelierAttachmentPreview({ owner, item, disabled, onRemove }: {
  owner: string; item: AtelierAttachment; disabled?: boolean; onRemove?: () => void;
}) {
  const [preview, setPreview] = useState<string | null>();
  useEffect(() => {
    let active = true;
    let objectUrl: string | undefined;
    void readAtelierReference(owner, item.id).then((file) => {
      if (!active) return;
      if (file) objectUrl = URL.createObjectURL(file);
      setPreview(objectUrl ?? null);
    }, () => { if (active) setPreview(null); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [owner, item.id]);
  return <li className={chip}>
    {preview && <Image src={preview} alt="" width={36} height={36} unoptimized className="size-9 rounded object-cover" />}
    <span className="max-w-36 truncate text-xs" title={item.name}>{item.name}</span>
    {preview === null && <span className="text-xs">Image missing</span>}
    {onRemove && <RemoveReference label={item.name} disabled={disabled} onRemove={onRemove} />}
  </li>;
}

export function AtelierInspirationPreview({ id, onRemove, disabled }: { id: AtelierInspirationId; onRemove?: () => void; disabled?: boolean }) {
  const { name, image } = atelierInspiration[id];
  return <li className={chip}>
    <Image src={`/showcase/atelier/${image}.webp`} alt="" width={32} height={32} unoptimized className="size-8 rounded bg-(--luminous-glacier)/65 object-contain" />
    <span className="text-xs">{name}</span>
    {onRemove && <RemoveReference label={name} disabled={disabled} onRemove={onRemove} />}
  </li>;
}

function RemoveReference({ label, disabled, onRemove }: { label: string; disabled?: boolean; onRemove: () => void }) {
  return <button type="button" disabled={disabled} aria-label={`Remove ${label}`} onClick={onRemove}
    className="grid min-h-11 min-w-11 place-items-center rounded-md hover:bg-ring-primary/8"><X size={15} aria-hidden /></button>;
}
