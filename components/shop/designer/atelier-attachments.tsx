"use client";

import Image from "next/image";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import type { AtelierAttachment } from "@/lib/catalog/atelier-creative-state";
import { readAtelierReference } from "@/lib/catalog/atelier-reference-storage";

export function AtelierAttachmentPreview({ owner, item, disabled, onRemove }: {
  owner: string; item: AtelierAttachment; disabled?: boolean; onRemove: () => void;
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
  return <li className="flex max-w-full items-center gap-2 rounded-lg border border-ring-primary/12 bg-white/60 p-1.5 motion-safe:animate-in motion-safe:fade-in-0">
    {preview && <Image src={preview} alt="" width={36} height={36} unoptimized className="size-9 rounded object-cover" />}
    <span className="max-w-36 truncate text-xs" title={item.name}>{item.name}</span>
    {preview === null && <span className="text-xs">Image missing</span>}
    <button type="button" disabled={disabled} aria-label={`Remove ${item.name}`} onClick={onRemove}
      className="grid min-h-11 min-w-11 place-items-center rounded-md hover:bg-ring-primary/8"><X size={15} aria-hidden /></button>
  </li>;
}
