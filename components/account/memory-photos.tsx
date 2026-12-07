"use client";

import Image from "next/image";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { z } from "zod";
import { accountTextButton } from "@/components/account/account-form";
import { maxMemoryPhotoBytes, type memoryPhotoGallery } from "@/lib/memory-photo";

type Gallery = z.output<typeof memoryPhotoGallery>;
const unavailable = "Could not open this photo. Try again.";
const formats = ["image/jpeg", "image/png", "image/webp"];

export function MemoryPhotos({ gallery, expiresAt, cardId, onAccessChanged }: {
  gallery: Gallery;
  expiresAt: number;
  cardId?: string;
  onAccessChanged: () => void;
}) {
  const heading = useId();
  const [index, setIndex] = useState(0);
  const [source, setSource] = useState<string>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController>(null);
  const objectUrl = useRef<string>(null);
  const photo = gallery.items[index];
  const title = photo.title ?? (gallery.items.length === 1 ? "Memory photo" : `Photo ${index + 1}`);
  const Heading = cardId ? "h4" : "h2";

  useEffect(() => () => {
    request.current?.abort();
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
  }, []);

  const hidePhoto = useCallback(() => {
    request.current?.abort();
    request.current = null;
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
    setSource(undefined);
    setPending(false);
    setError("");
  }, []);

  useEffect(() => {
    const conceal = () => { if (document.hidden) hidePhoto(); };
    document.addEventListener("visibilitychange", conceal);
    window.addEventListener("pagehide", hidePhoto);
    return () => {
      document.removeEventListener("visibilitychange", conceal);
      window.removeEventListener("pagehide", hidePhoto);
    };
  }, [hidePhoto]);

  async function showPhoto() {
    if (request.current || document.hidden) return;
    if (Date.now() >= expiresAt) return onAccessChanged();
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError("");
    try {
      const query = new URLSearchParams({ photo: photo.id, ...(cardId && { card: cardId }) });
      const endpoint = cardId ? "/api/account/memory/notes" : "/api/memory/invitation";
      const response = await fetch(`${endpoint}?${query}`, {
        cache: "no-store", credentials: "same-origin", redirect: "error", signal: controller.signal,
        headers: { "X-Memory-Photo-View": gallery.view },
      });
      controller.signal.throwIfAborted();
      if ([401, 403, 404, 409].includes(response.status)) return onAccessChanged();
      if (!response.ok || !formats.includes(response.headers.get("Content-Type") ?? "")) throw new Error(unavailable);
      const blob = await response.blob();
      controller.signal.throwIfAborted();
      if (Date.now() >= expiresAt) return onAccessChanged();
      if (document.hidden) return;
      if (blob.size === 0 || blob.size > maxMemoryPhotoBytes) throw new Error(unavailable);
      objectUrl.current = URL.createObjectURL(blob);
      setSource(objectUrl.current);
    } catch {
      if (!controller.signal.aborted) setError(unavailable);
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending(false);
      }
    }
  }

  function move(offset: number) {
    hidePhoto();
    setIndex(index + offset);
  }

  return (
    <section className="mt-4 min-w-0 rounded-2xl border border-ring-primary/12 bg-white p-4"
      aria-labelledby={heading} aria-busy={pending}>
      <Heading id={heading} className="font-serif text-2xl">{cardId ? "Saved photos" : "Shared photos"}</Heading>
      <p className="mt-2 wrap-anywhere text-sm" aria-live="polite">{title}</p>
      {error && <p role="alert" className="mt-2 text-sm text-red-800">{error}</p>}
      {source && <Image src={source} width={720} height={720} alt={title} unoptimized
        className="mt-3 h-auto max-h-96 w-auto max-w-full rounded-xl object-contain"
        onError={() => { hidePhoto(); setError(unavailable); }} />}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" className={accountTextButton} disabled={pending} aria-expanded={Boolean(source)}
          onClick={() => source ? hidePhoto() : void showPhoto()}>
          {pending ? "Opening photo…" : source ? "Hide photo" : "Show photo"}
        </button>
        {gallery.items.length > 1 && <>
          <button type="button" className={accountTextButton} disabled={index === 0} onClick={() => move(-1)}>Previous</button>
          <button type="button" className={accountTextButton} disabled={index === gallery.items.length - 1} onClick={() => move(1)}>Next</button>
          <span className="text-sm text-shop-muted" aria-live="polite">{index + 1} of {gallery.items.length}</span>
        </>}
      </div>
    </section>
  );
}
