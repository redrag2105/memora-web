"use client";

import Image from "next/image";
import { buttonVariants } from "@/components/ui/button";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { accountClient, withAccountSessionLock } from "@/lib/account-client";
import { maxMemoryPhotoBytes, memoryPhotoView } from "@/lib/memory-photo";

type Photo = z.output<typeof memoryPhotoView>;
const failure = z.object({ error: z.string().min(1).max(250) });
const unavailable = "Photos are temporarily unavailable. Check the card again.";
const uncertain = "The photo could not be confirmed. Check the card before trying again.";
const formClass = "mt-3 grid min-w-0 max-w-md gap-3";
const buttonClass = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "w-fit" });

export function MemoryFirstPhoto({ cardId }: { cardId: string }) {
  const title = useId();
  const [info, setInfo] = useState<Photo>();
  const [pending, setPending] = useState<"check" | "save">();
  const [error, setError] = useState<string>();
  const [preview, setPreview] = useState(false);
  const [saved, setSaved] = useState(false);
  const active = useRef<AbortController | null>(null);
  const endpoint = "/api/account/memory/photo";
  const path = `${endpoint}?card=${cardId}`;

  useEffect(() => () => active.current?.abort(), []);

  async function checkPhoto(file?: File, snapshot?: string) {
    if (active.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    const writing = Boolean(file && snapshot);
    active.current = controller;
    setPending(writing ? "save" : "check");
    setError(undefined);
    setSaved(false);
    setPreview(false);
    const send = () => fetch(path, {
      signal, credentials: "same-origin", redirect: "error", cache: "no-store",
      ...(file && snapshot && { method: "POST", headers: { "Content-Type": file.type, "X-Memory-Photo-Review": snapshot }, body: file }),
    });
    try {
      let response = await (writing ? withAccountSessionLock(send) : send());
      if (!writing && response.status === 401) {
        const session = await accountClient.recoverSession();
        signal.throwIfAborted();
        if (session.state === "signed-in") response = await send();
      }
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        setInfo(undefined);
        setError(failure.safeParse(payload).data?.error ?? (writing ? uncertain : unavailable));
        return;
      }
      const result = memoryPhotoView.parse(payload);
      if (result.cardId !== cardId || (writing && result.state !== "photo")) throw new Error(uncertain);
      setInfo(result);
      setSaved(writing);
    } catch {
      if (!signal.aborted) {
        setInfo(undefined);
        setError(writing ? uncertain : unavailable);
      }
    } finally {
      if (active.current === controller) active.current = null;
      if (!signal.aborted) setPending(undefined);
    }
  }

  function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (info?.state !== "ready") return;
    const file = new FormData(event.currentTarget).get("photo");
    if (!(file instanceof File) || !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size <= 0 || file.size > maxMemoryPhotoBytes) {
      setError("Select a JPG, PNG or WebP image up to 8 MB.");
      return;
    }
    void checkPhoto(file, info.snapshot);
  }

  return (
    <section aria-labelledby={title} className="mt-5 min-w-0 border-t border-ring-primary/12 pt-4 text-sm" aria-busy={Boolean(pending)}>
      <h3 id={title} className="text-base font-semibold">Add a Memory photo</h3>
      {error && <p role="alert" className="mt-2 wrap-anywhere text-red-800">{error}</p>}
      {saved && <p role="status" className="mt-2">Photo saved.</p>}
      {!info && <button type="button" className={`${buttonClass} mt-2`} disabled={Boolean(pending)} onClick={() => void checkPhoto()}>
        {pending ? "Checking…" : error ? "Check photo status" : "Choose a photo"}
      </button>}
      {info?.state === "unavailable" && <p role="status" className="mt-2">This card cannot accept a new photo with its current contents.</p>}
      {info?.state === "photo" && (
        <div className="mt-3 space-y-2">
          <div className="flex flex-wrap gap-4">
            <button type="button" className={buttonClass} aria-expanded={preview} onClick={() => setPreview(!preview)}>
              {preview ? "Hide photo" : "View saved photo"}
            </button>
            <button type="button" className={buttonClass} onClick={() => void checkPhoto()} disabled={Boolean(pending)}>
              {pending ? "Checking…" : "Add another photo"}
            </button>
          </div>
          {preview && <Image src={`${path}&image=${info.photoId}`} alt="Saved Memory photo" width={720} height={720} unoptimized
            className="h-auto max-h-80 w-auto max-w-full rounded-lg object-contain"
            onError={() => { setPreview(false); setInfo(undefined); setError(unavailable); }} />}
        </div>
      )}
      {info?.state === "ready" && <form method="post" onSubmit={upload} className={formClass}>
        <p>Upload a JPG, PNG or WebP image up to 8 MB.
          {info.existingPhotos > 0 && " The new photo will be added after your saved contents."}</p>
        <label className="grid min-w-0 gap-2 font-medium">
          Photo file
          <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required disabled={Boolean(pending)}
            className="w-full min-w-0 focus-visible:outline-2" />
        </label>
        <div className="flex flex-wrap gap-4">
          <button type="submit" className={buttonClass} disabled={Boolean(pending)}>{pending ? "Saving photo…" : "Save photo"}</button>
          <button type="button" className={buttonClass} disabled={Boolean(pending)} onClick={() => { setInfo(undefined); setError(undefined); }}>Cancel</button>
        </div>
      </form>}
    </section>
  );
}
