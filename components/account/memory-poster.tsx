"use client";

/* eslint-disable @next/next/no-img-element -- The kit has pre-sized layers and masks. Private photos use short-lived browser blob URLs. */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { AudioLines, Fingerprint, ImagePlus } from "lucide-react";
import { defaultMemoryCrop, photoTransform, type MemoryCrop, type MemoryLayout, type MemoryPosterData } from "@/lib/memory-kit";
import { maxMemoryPhotoBytes } from "@/lib/memory-photo";
import type { MemorySignatureView } from "@/lib/memory-templates";
import type { DigitalSignatureService } from "@/lib/catalog/mf01-configuration";
import { MemoryPosterSignature } from "./memory-poster-signature";
import "./memory-poster-fonts.css";

export type MemoryPosterAccess = { endpoint: string; query?: Record<string, string>; header: string; view: string; expiresAt: number };
type Photo = { id?: string; url?: string; crop: MemoryCrop };
const families: Record<string, string> = {
  serif: "var(--font-serif)",
  sans: "var(--font-sans)",
  mono: "var(--font-mono), monospace",
  "barlow-condensed": '"Barlow Condensed", var(--font-sans)',
  "great-vibes": '"Great Vibes", var(--font-serif)',
  lora: '"Lora", var(--font-serif)',
  "patrick-hand": '"Patrick Hand", var(--font-sans)',
};

const kitFonts: Record<string, Record<string, readonly [family: string, weight?: number]>> = {
  "sweet-ribbon": { title: ["Baloo"], recipientName: ["Quicksand"], message: ["Be Vietnam"] },
  "sobre-mi": { message: ["IBM Plex Mono", 500] },
  "pocket-sunshine": { title: ["Nunito"], recipientName: ["Quicksand"], message: ["Be Vietnam"] },
  "maison-des-souvenirs": { message: ["TeX Gyre Pagella"] },
  "forever-always": { title: ["Cardo VN"], message: ["TeX Gyre Termes"] },
  "eternal-vow": { message: ["TeX Gyre Pagella"] },
  "letters-of-a-lifetime": { title: ["Great Vibes"], message: ["TeX Gyre Termes"] },
  "to-my-dearest": { recipientName: ["TeX Gyre Termes"], message: ["TeX Gyre Pagella"] },
  "somewhere-with-you": { title: ["Playfair Display"], recipientName: ["Playfair Display", 500], message: ["Public Sans"] },
  "unsent-letters": { title: ["Cardo VN"], recipientName: ["Cardo VN"], message: ["Cardo VN"] },
  "wildflower-wishes": { title: ["Cormorant Garamond Kit"], recipientName: ["TeX Gyre Termes"], message: ["Lora"] },
  "in-full-bloom": { title: ["Cardo VN"], message: ["Cardo VN"] },
  "little-things": { title: ["Baloo"], message: ["Be Vietnam"] },
  "silent-moments": { title: ["Fraunces", 600], recipientName: ["Inter"], message: ["Inter"] },
};

function PosterPhoto({ layer, path, photo, access, emptyLabel }: {
  layer: Extract<MemoryLayout["layers"][number], { type: "photo" }>; path: string; photo?: Photo; access?: MemoryPosterAccess; emptyLabel?: boolean;
}) {
  const [source, setSource] = useState<string>();
  const [failed, setFailed] = useState(false);
  const photoId = photo?.id;
  const endpoint = access?.endpoint, queryString = JSON.stringify(access?.query), header = access?.header;
  const view = access?.view, expiresAt = access?.expiresAt;
  useEffect(() => {
    if (!photoId || !endpoint || !header || !view || !expiresAt || expiresAt <= Date.now()) return;
    let active: AbortController | undefined;
    let url: string | undefined;
    function clear() {
      active?.abort();
      active = undefined;
      if (url) URL.revokeObjectURL(url);
      url = undefined;
    }
    const params = new URLSearchParams(queryString ? JSON.parse(queryString) : undefined);
    params.set("photo", photoId);
    const load = () => {
      if (Date.now() >= expiresAt) return;
      const controller = new AbortController();
      active = controller;
      void fetch(`${endpoint}?${params}`, { cache: "no-store", credentials: "same-origin", redirect: "error",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]), headers: { [header]: view } }).then(async (response) => {
        if (!response.ok || !["image/webp", "image/png", "image/jpeg"].includes(response.headers.get("Content-Type") ?? "")) throw new Error("Photo unavailable");
        const blob = await response.blob();
        if (!blob.size || blob.size > maxMemoryPhotoBytes) throw new Error("Photo unavailable");
        if (!controller.signal.aborted && Date.now() < expiresAt) {
          url = URL.createObjectURL(blob);
          setFailed(false);
          setSource(url);
        }
      }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    };
    // Keep the decoded photo in the mounted view until its access proof expires.
    // Owner sign-out and recipient concealment unmount the view and revoke its URL.
    const start = window.setTimeout(load, 0);
    const expiry = window.setTimeout(() => { clear(); setSource(undefined); }, expiresAt - Date.now() + 20);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(expiry);
      clear();
    };
  }, [endpoint, expiresAt, header, photoId, queryString, view]);
  const [, , width, height] = layer.box;
  const { x, y, zoom } = photoTransform(width, height, layer.rotation, photo?.crop ?? defaultMemoryCrop);
  const image = photo?.url ?? source;
  return <div className="absolute inset-0 grid place-items-center overflow-hidden bg-[#d9d1c1]" style={{
    maskImage: `url(${path}/${layer.maskPng})`, maskMode: "luminance", maskSize: "100% 100%", maskRepeat: "no-repeat",
  }}>
    {image ? <img src={image} alt="" decoding="async" className="absolute inset-0 size-full object-cover" style={{
      transform: `translate(${x}%, ${y}%) rotate(${layer.rotation}deg) scale(${zoom})`,
    }} /> : <span className="grid justify-items-center gap-1 px-1 text-center font-sans text-[2.5cqw] text-[#48392a]">
      {failed ? "Photo unavailable" : photoId ? "Loading photo…" : emptyLabel &&
        <><ImagePlus aria-hidden className="size-[5cqw]" />Your photo</>}
    </span>}
  </div>;
}

function PosterField({ layoutId, field, text, canvasWidth, onFit }: {
  layoutId: string; field: MemoryLayout["fields"][number]; text: string; canvasWidth: number; onFit?: (id: string, fits: boolean) => void;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    function fit() {
      if (!element || !element.clientWidth) return;
      const setSize = (size: number) => { element.style.fontSize = `${size / canvasWidth * 100}cqw`; };
      const fits = () => element.scrollHeight <= element.clientHeight + 1;
      setSize(field.fontSize);
      if (!fits()) {
        let low = Math.min(field.fontSize, field.minFontSize);
        let high = field.fontSize;
        while (high - low > 1) {
          const middle = (low + high) / 2;
          setSize(middle);
          if (fits()) low = middle;
          else high = middle;
        }
        setSize(low);
      }
      onFit?.(field.id, fits());
    }
    fit();
    let frame = 0;
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fit); };
    const observer = new ResizeObserver(schedule);
    observer.observe(element);
    document.fonts.addEventListener("loadingdone", schedule);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); document.fonts.removeEventListener("loadingdone", schedule); };
  }, [canvasWidth, field, onFit, text]);
  const face = kitFonts[layoutId]?.[field.id];
  const fallback = families[field.family] ?? families.serif;
  return <p ref={ref} className="pointer-events-none absolute inset-0 overflow-hidden leading-none wrap-anywhere whitespace-pre-wrap" style={{
    color: field.color, fontFamily: face ? `"${face[0]}", ${fallback}` : fallback, fontSize: `${field.fontSize / canvasWidth * 100}cqw`,
    fontWeight: face?.[1] ?? field.fontWeight, fontStyle: field.fontStyle, textAlign: field.textAlign as CSSProperties["textAlign"],
    lineHeight: field.lineHeight / field.fontSize, letterSpacing: `${field.letterSpacing / canvasWidth * 100}cqw`,
  }}>{text}</p>;
}

export function MemoryPhotoCrop({ layout, id, photo, access, onReframe }: {
  layout: MemoryLayout; id: string; photo: Photo; access?: MemoryPosterAccess; onReframe?: (crop: MemoryCrop) => void;
}) {
  const drag = useRef<{ pointer: number; x: number; y: number; width: number; height: number; crop: MemoryCrop }>(null);
  const layer = layout.layers.find((entry): entry is Extract<MemoryLayout["layers"][number], { type: "photo" }> =>
    entry.type === "photo" && entry.id === id);
  if (!layer) return null;
  const [, , width, height] = layer.box;
  return <div className={`relative mx-auto w-full max-w-72 select-none [container-type:inline-size] ${onReframe ? "touch-none cursor-grab active:cursor-grabbing" : ""}`}
    data-memory-crop-frame={onReframe ? "" : undefined} style={{ aspectRatio: width / height }} onDragStart={(event) => event.preventDefault()}
    onPointerDown={(event) => {
      if (!onReframe || event.button !== 0 || drag.current) return;
      const frame = event.currentTarget;
      const { width, height } = frame.getBoundingClientRect();
      drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, width, height, crop: photo.crop };
      frame.setPointerCapture(event.pointerId);
    }} onPointerMove={(event) => {
      const start = drag.current;
      if (!start || start.pointer !== event.pointerId) return;
      const limit = (value: number) => Math.max(-100, Math.min(100, Math.round(value)));
      onReframe?.({ ...start.crop, x: limit(start.crop.x + 100 * (event.clientX - start.x) / start.width),
        y: limit(start.crop.y + 100 * (event.clientY - start.y) / start.height) });
    }} onLostPointerCapture={() => { drag.current = null; }}>
    <PosterPhoto layer={layer} path={`/memory-kit/v${layout.version}/${layout.id}`} photo={photo} access={access} />
  </div>;
}

export function MemoryPoster({ layout, data, access, localPhotos, onFit, emptyPhotoLabels, signature, signatureAccess, onSignatureReady, hideSignatureFallback, previewSignatures, onSelect }: {
  layout: MemoryLayout; data: MemoryPosterData; access?: MemoryPosterAccess; localPhotos?: Record<string, Photo | null>; onFit?: (id: string, fits: boolean) => void;
  emptyPhotoLabels?: boolean;
  signature?: MemorySignatureView; signatureAccess?: MemoryPosterAccess; hideSignatureFallback?: boolean;
  previewSignatures?: readonly DigitalSignatureService[];
  onSignatureReady?: (ready: boolean | undefined) => void;
  onSelect?: (kind: "photo" | "text", id: string) => void;
}) {
  const path = `/memory-kit/v${layout.version}/${layout.id}`;
  const { width, height } = layout.canvas;
  function position([x, y, w, h]: number[]): CSSProperties {
    return { left: `${x / width * 100}%`, top: `${y / height * 100}%`, width: `${w / width * 100}%`, height: `${h / height * 100}%` };
  }
  return <div aria-hidden={onSelect ? undefined : true} className="relative isolate overflow-hidden bg-ring-background-warm [container-type:inline-size]" style={{ aspectRatio: `${width}/${height}` }}>
    {layout.layers.map((layer) => layer.type === "static" ? <img key={layer.asset} src={`${path}/${layer.asset}`} alt="" decoding="async"
      className="pointer-events-none absolute" style={position(layer.box)} /> : <div key={layer.id} className="absolute" style={position(layer.box)}>
      <PosterPhoto key={`${data.photos[layer.id]?.id ?? ""}:${access?.view ?? ""}`} path={path} layer={layer}
        photo={localPhotos && layer.id in localPhotos ? localPhotos[layer.id] ?? undefined : data.photos[layer.id]} access={access}
        emptyLabel={emptyPhotoLabels} />
    </div>)}
    {layout.fields.map((field) => <div key={field.id} className="absolute" style={{ ...position(field.box), transform: `rotate(${field.rotation}deg)` }}>
      <PosterField layoutId={layout.id} field={field} text={data.text[field.id]?.normalize("NFC") ?? ""} canvasWidth={width} onFit={onFit} />
    </div>)}
    {(signature || !hideSignatureFallback) && <MemoryPosterSignature key={signature ? `${(signatureAccess ?? access)?.view}:${signature.kind}:${signature.expiresAt}` : "fallback"}
      signature={signature} access={signatureAccess ?? access} fallback={hideSignatureFallback ? undefined : `${path}/${layout.signature.asset}`}
      style={position(layout.signature.box)} onReady={onSignatureReady} />}
    {!signature && !!previewSignatures?.length && <div role="img"
      aria-label={`Illustrative engraving symbols: ${previewSignatures.map((service) => service === "FINGERPRINT" ? "Fingerprint" : "SoundWave").join(", ")}`}
      className="pointer-events-none absolute flex items-center justify-center text-current opacity-65" style={position(layout.signature.box)}>
      {previewSignatures.map((service) => {
        const Icon = service === "FINGERPRINT" ? Fingerprint : AudioLines;
        return <Icon key={service} aria-hidden className="h-full w-2/5 max-w-12" strokeWidth={1.25} />;
      })}
    </div>}
    {onSelect && [...layout.layers.flatMap((layer) => layer.type === "photo" ? [{ kind: "photo" as const, id: layer.id, box: layer.box }] : []),
      ...layout.fields.map((field) => ({ kind: "text" as const, id: field.id, box: field.box }))].map(({ kind, id, box }) => <button
        key={id} type="button" className="absolute z-10 hover:outline-1 hover:outline-ring-primary focus-visible:outline-2 focus-visible:outline-ring-primary"
        style={position(box)} onClick={() => onSelect(kind, id)} aria-label={`Edit ${kind === "photo" ? id === "photo_main" ? "main photo" : id.replace("_", " ") : id === "recipientName" ? "recipient name" : id}`} />)}
  </div>;
}
