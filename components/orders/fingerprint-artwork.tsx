"use client";

import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { accountClient } from "@/lib/account-client";
import { customerFingerprintArtwork } from "@/lib/customer-fingerprint-artwork";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

type Artwork = z.infer<typeof customerFingerprintArtwork>;
type Crop = { shape: string; offsetX: number; offsetY: number; zoom: number };
type Command = { action: "crop"; crop: Crop }
  | { action: "accept"; artworkVersionId: string; createdAt: string };
const endpoint = "/api/account/orders/fingerprint-artwork";
const failure = z.object({ error: z.string() });
const controls = [
  { name: "offsetX", label: "Left or right", min: -1, max: 1 },
  { name: "offsetY", label: "Up or down", min: -1, max: 1 },
  { name: "zoom", label: "Zoom", min: 1, max: 3 },
] as const;

export function FingerprintArtwork({ order, ring, version, buttonClass, onAccepted, onDirty, onWriting, onPreview }: {
  order: string; ring: string; version: string; buttonClass: string; onAccepted: () => void;
  onDirty?: (dirty: boolean) => void; onWriting?: (writing: boolean) => void;
  onPreview?: (preview: { svg?: string; image?: string; accepted: boolean } | undefined) => void;
}) {
  const active = useRef<AbortController | null>(null);
  const [artwork, setArtwork] = useState<Artwork>();
  const [selected, setSelected] = useState("");
  const [seen, setSeen] = useState("");
  const [pending, setPending] = useState<"load" | Command["action"]>();
  const [confirming, setConfirming] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [message, setMessage] = useState("");
  const [authorizedUntil, setAuthorizedUntil] = useState(0);
  const [draft, setDraft] = useState<Crop>();
  const drag = useRef<{ id: number; x: number; y: number; offsetX: number; offsetY: number }>(null);
  const selection = artwork?.versions.find(({ versionId }) => versionId === (artwork.acceptedVersionId ?? selected));
  const crop = draft ?? selection;
  const changed = Boolean(draft && selection && (draft.shape !== selection.shape || draft.offsetX !== selection.offsetX ||
    draft.offsetY !== selection.offsetY || draft.zoom !== selection.zoom));
  const localImage = changed && Boolean(artwork?.baseImageUrl);
  const image = localImage ? artwork?.baseImageUrl : selection?.previewPngUrl ?? selection?.previewSvgUrl;
  const previewSvg = selection?.previewSvgUrl, previewImage = selection?.previewPngUrl ?? previewSvg;
  const accepted = Boolean(artwork?.acceptedVersionId);
  useEffect(() => {
    onPreview?.(changed || needsRefresh || !previewImage ? undefined : { svg: previewSvg ?? undefined, image: previewImage, accepted });
  }, [onPreview, changed, needsRefresh, previewSvg, previewImage, accepted]);
  const load = useEffectEvent(() => { void run(); });
  useEffect(() => {
    const scheduled = new AbortController();
    queueMicrotask(() => { if (!scheduled.signal.aborted) load(); });
    return () => { scheduled.abort(); active.current?.abort(); active.current = null; };
  }, []);
  useEffect(() => { onDirty?.(changed); }, [changed, onDirty]);
  useEffect(() => {
    if (!authorizedUntil) return;
    const expire = () => {
      setNeedsRefresh(true);
      setSeen("");
      setMessage("The artwork link expired. Reload the artwork to continue.");
    };
    const timer = window.setTimeout(expire, Math.max(0, authorizedUntil - Date.now()));
    const onVisibility = () => { if (Date.now() >= authorizedUntil) expire(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", onVisibility); };
  }, [authorizedUntil]);

  async function run(command?: Command) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(command?.action ?? "load");
    if (command) onWriting?.(true);
    setMessage("");
    setConfirming(false);
    try {
      const target = { order, ring, version };
      const request = () => fetch(command ? endpoint : `${endpoint}?${new URLSearchParams(target)}`, {
        cache: "no-store", credentials: "same-origin", redirect: "error", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(24_000)]),
        ...(command && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...target, ...command }) }),
      });
      let response = await request();
      if (!command && response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") response = await request();
      const data: unknown = await response.json();
      controller.signal.throwIfAborted();
      if (!response.ok) {
        setMessage(failure.safeParse(data).data?.error ?? "The fingerprint could not be loaded.");
        const revoked = [401, 403, 404, 409, 410].includes(response.status);
        setNeedsRefresh(revoked || Boolean(command && response.status >= 500));
        if (revoked) { setArtwork(undefined); setSeen(""); }
        return;
      }
      const result = customerFingerprintArtwork.parse(data);
      const sameArtwork = !command && !result.acceptedVersionId && result.currentVersionId === artwork?.currentVersionId &&
        result.versions.some(({ versionId, createdAt }) => versionId === selected && createdAt === selection?.createdAt);
      setAuthorizedUntil(Date.now() + 295_000);
      setArtwork({ ...result, frames: result.frames ?? (command ? artwork?.frames : undefined) });
      setSelected(sameArtwork ? selected : result.acceptedVersionId ?? result.currentVersionId);
      setSeen("");
      if (!sameArtwork) setDraft(undefined);
      setNeedsRefresh(false);
      if (command?.action === "accept") onAccepted();
    } catch {
      if (controller.signal.aborted) return;
      setNeedsRefresh(Boolean(command));
      setMessage(command ? "We couldn’t verify the update. Reload the artwork to check its status." : "The fingerprint could not be loaded. Try again.");
    } finally {
      if (active.current === controller) {
        active.current = null;
        if (!controller.signal.aborted) setPending(undefined);
        if (command && !controller.signal.aborted) onWriting?.(false);
      }
    }
  }

  function renderCrop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft && changed) void run({ action: "crop", crop: draft });
  }

  return <section aria-label="Fingerprint artwork" aria-busy={Boolean(pending)}
    className="mt-6 grid min-w-0 gap-4 border-t border-customer-border/45 py-5">
    <div>
      <h2 className="font-semibold">Fingerprint artwork</h2>
      <p className="mt-1 text-sm text-ring-primary/75">{artwork?.acceptedVersionId ? "Artwork confirmed. You can now save the placement for this ring."
        : "Review your scan and choose the artwork to place on the ring."}</p>
    </div>
    {pending === "load" && !artwork && <Skeleton className="h-60 max-w-lg" />}
    {(!artwork || needsRefresh) && pending !== "load" && <button type="button" className={buttonClass} disabled={Boolean(pending)} onClick={() => void run()}>
      {artwork ? "Reload artwork" : "View fingerprint artwork"}
    </button>}
    {artwork && selection && crop && <div className="grid min-w-0 gap-5">
      <div className="grid min-w-0 content-start gap-3">
        {!artwork.acceptedVersionId && artwork.versions.length > 1 && <fieldset className="flex min-w-0 flex-wrap gap-2" disabled={Boolean(pending || needsRefresh || changed)}>
          <legend className="mb-2 text-sm font-medium">Artwork versions</legend>
          {artwork.versions.map(({ versionId }) => <button type="button" key={versionId} aria-pressed={selected === versionId}
            className={`${buttonClass} aria-pressed:border-ring-primary aria-pressed:bg-ring-primary/8`}
            onClick={() => { setSelected(versionId); setConfirming(false); setDraft(undefined); }}>{versionId.toUpperCase()}</button>)}
        </fieldset>}
        <figure className="grid gap-2 border-y border-ring-primary/12 bg-shop-cream/70 p-4 text-sm">
          {image && !needsRefresh ? (
            <div className={`relative mx-auto grid aspect-square w-full touch-pan-y place-items-center overflow-hidden ${artwork.acceptedVersionId ? "max-w-36" : "max-w-72"}`}
              onPointerDown={(event) => {
                if (pending || !artwork.canCrop || !artwork.baseImageUrl || event.button !== 0) return;
                drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, offsetX: crop.offsetX, offsetY: crop.offsetY };
                event.currentTarget.setPointerCapture(event.pointerId);
              }} onPointerMove={(event) => {
                const start = drag.current;
                if (start?.id !== event.pointerId || pending) return;
                const size = event.currentTarget.getBoundingClientRect().width;
                const clamp = (value: number) => Math.max(-1, Math.min(1, value));
                setDraft({ shape: crop.shape, zoom: crop.zoom, offsetX: clamp(start.offsetX - 2 * (event.clientX - start.x) / size),
                  offsetY: clamp(start.offsetY - 2 * (event.clientY - start.y) / size) });
              }} onLostPointerCapture={() => { drag.current = null; }}>
              <div className="grid size-full place-items-center overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={image} src={image} alt="Fingerprint engraving artwork" referrerPolicy="no-referrer" draggable={false}
              className="pointer-events-none block size-full object-contain" style={localImage ? {
                transform: `translate(${-crop.offsetX * 50}%, ${-crop.offsetY * 50}%) scale(${crop.zoom})`,
              } : undefined} onLoad={() => setSeen(image)} onError={() => {
                setSeen("");
                setNeedsRefresh(true);
                setMessage("The artwork preview expired or couldn’t be loaded. Reload it for a fresh link.");
              }} />
              {localImage && <span aria-hidden className="pointer-events-none absolute inset-[8%] rounded-md border border-dashed border-ring-primary/60" />}
              </div>
            </div>
          ) : <p>Fingerprint preview unavailable.</p>}
          <figcaption>{artwork.acceptedVersionId ? "Confirmed artwork" : localImage ? "Crop guide. Render the crop to see its exact frame." : "Rendered artwork"}</figcaption>
        </figure>
      </div>
      <div className="grid min-w-0 content-start gap-3 text-sm">
        {artwork.canCrop && artwork.frames?.length && !needsRefresh ? <form onSubmit={renderCrop}>
          <fieldset disabled={Boolean(pending)} className="grid gap-2">
            <legend className="mb-2 font-semibold">Crop and frame</legend>
            <div className="flex flex-wrap gap-x-3 gap-y-2">
              {artwork.frames.map(({ code, name }) => <Button type="button" key={code} variant="customer-secondary" size="customer"
                aria-pressed={crop.shape === code} className="aria-pressed:border-ring-primary aria-pressed:bg-ring-accent/15"
                onClick={() => setDraft({ ...crop, shape: code })}>{name}</Button>)}
            </div>
            {controls.map(({ name, label, min, max }) => <label className="grid gap-1" key={name}>
              {label}<input type="range" name={name} min={min} max={max} step="0.05" value={crop[name]}
                onChange={(event) => setDraft({ ...crop, [name]: event.currentTarget.valueAsNumber })} className="min-h-9 w-full accent-ring-primary" />
            </label>)}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="customer-secondary" size="customer" disabled={!changed}>{pending === "crop" ? "Rendering crop…" : "Preview crop"}</Button>
              <Button type="button" variant="customer-tertiary" size="customer" disabled={!changed} onClick={() => setDraft(undefined)}>Reset crop</Button>
            </div>
          </fieldset>
        </form> : null}
        {artwork.writable && !artwork.acceptedVersionId && image && !needsRefresh && !changed &&
          (confirming ? <div className="grid gap-2">
            <p>{artwork.shared ? "This confirms the same artwork for both rings linked to this fingerprint."
              : "This confirms the selected artwork for your ring."} You can still adjust the engraving placement.</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="customer-primary" size="customer" disabled={Boolean(pending) || seen !== image}
                onClick={() => void run({ action: "accept", artworkVersionId: selection.versionId, createdAt: selection.createdAt })}>Confirm artwork</Button>
              <button type="button" className={buttonClass} onClick={() => setConfirming(false)}>Cancel</button>
            </div>
          </div> : <button type="button" className={buttonClass} disabled={Boolean(pending) || seen !== image}
            onClick={() => setConfirming(true)}>{pending === "accept" ? "Confirming artwork…" : "Use this artwork"}</button>)}
      </div>
    </div>}
    {message && <p role="status" className="wrap-anywhere text-sm text-ring-primary/80">{message}</p>}
  </section>;
}
