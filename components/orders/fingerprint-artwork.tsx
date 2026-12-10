"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { accountClient } from "@/lib/account-client";
import { customerFingerprintArtwork } from "@/lib/customer-fingerprint-artwork";

type Artwork = z.infer<typeof customerFingerprintArtwork>;
type Command = { action: "crop"; crop: { shape: string; offsetX: number; offsetY: number; zoom: number } }
  | { action: "accept"; artworkVersionId: string; createdAt: string };
const endpoint = "/api/account/orders/fingerprint-artwork";
const failure = z.object({ error: z.string() });
const controls = [
  { name: "offsetX", label: "Left or right", min: -1, max: 1 },
  { name: "offsetY", label: "Up or down", min: -1, max: 1 },
  { name: "zoom", label: "Zoom", min: 1, max: 3 },
] as const;

export function FingerprintArtwork({ order, ring, version, buttonClass, onAccepted }: {
  order: string; ring: string; version: string; buttonClass: string; onAccepted: () => void;
}) {
  const active = useRef<AbortController | null>(null);
  const [artwork, setArtwork] = useState<Artwork>();
  const [selected, setSelected] = useState("");
  const [seen, setSeen] = useState("");
  const [pending, setPending] = useState<"load" | Command["action"]>();
  const [confirming, setConfirming] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [message, setMessage] = useState("");
  const selection = artwork?.versions.find(({ versionId }) => versionId === selected);
  const image = selection?.previewPngUrl ?? selection?.previewSvgUrl;
  useEffect(() => () => active.current?.abort(), []);

  async function run(command?: Command) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(command?.action ?? "load");
    setMessage("");
    setConfirming(false);
    try {
      const target = { order, ring, version };
      const request = () => fetch(command ? endpoint : `${endpoint}?${new URLSearchParams(target)}`, {
        cache: "no-store", credentials: "same-origin", redirect: "error", signal: controller.signal,
        ...(command && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...target, ...command }) }),
      });
      let response = await request();
      if (!command && response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") response = await request();
      const data: unknown = await response.json();
      controller.signal.throwIfAborted();
      if (!response.ok) {
        setMessage(failure.safeParse(data).data?.error ?? "The fingerprint could not be loaded.");
        setNeedsRefresh(Boolean(command && (response.status === 409 || response.status >= 500)));
        return;
      }
      const result = customerFingerprintArtwork.parse(data);
      setArtwork({ ...result, frames: result.frames ?? (command ? artwork?.frames : undefined) });
      setSelected(result.acceptedVersionId ?? result.currentVersionId);
      setSeen("");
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
      }
    }
  }

  function renderCrop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run({ action: "crop", crop: { shape: String(data.get("shape")), offsetX: Number(data.get("offsetX")),
      offsetY: Number(data.get("offsetY")), zoom: Number(data.get("zoom")) } });
  }

  return <section aria-label="Fingerprint artwork" aria-busy={Boolean(pending)}
    className="mt-6 grid min-w-0 gap-4 rounded-2xl border border-ring-primary/12 bg-white/75 p-4 sm:p-6">
    <div>
      <h2 className="font-semibold">Fingerprint artwork</h2>
      <p className="mt-1 text-sm text-ring-primary/75">{artwork?.acceptedVersionId ? "Artwork confirmed. You can now save the placement for this ring."
        : "Review your scan and choose the artwork to place on the ring."}</p>
    </div>
    {(!artwork || needsRefresh) && <button type="button" className={buttonClass} disabled={Boolean(pending)} onClick={() => void run()}>
      {pending === "load" ? "Loading artwork…" : artwork ? "Reload artwork" : "View fingerprint artwork"}
    </button>}
    {artwork && selection && <div className="grid min-w-0 gap-4 sm:grid-cols-2">
      <div className="grid min-w-0 content-start gap-3">
        {artwork.versions.length > 1 && <fieldset className="flex min-w-0 flex-wrap gap-2" disabled={Boolean(pending || needsRefresh)}>
          <legend className="mb-2 text-sm font-medium">Artwork versions</legend>
          {artwork.versions.map(({ versionId }) => <button type="button" key={versionId} aria-pressed={selected === versionId}
            className={`${buttonClass} aria-pressed:border-ring-primary aria-pressed:bg-ring-primary/8`}
            onClick={() => { setSelected(versionId); setConfirming(false); }}>{versionId.toUpperCase()}</button>)}
        </fieldset>}
        <figure className="grid gap-2 rounded-lg border border-ring-primary/12 bg-shop-cream/70 p-4 text-sm">
          {image && !needsRefresh ? (
            /* eslint-disable-next-line @next/next/no-img-element -- The signed artwork must bypass the shared image cache. */
            <img key={image} src={image} alt="Fingerprint engraving artwork" referrerPolicy="no-referrer"
              className="mx-auto block max-h-56 max-w-full object-contain" onLoad={() => setSeen(image)} onError={() => {
                setSeen("");
                setNeedsRefresh(true);
                setMessage("The artwork preview expired or couldn’t be loaded. Reload it for a fresh link.");
              }} />
          ) : <p>Fingerprint preview unavailable.</p>}
          <figcaption>{artwork.acceptedVersionId ? "Confirmed artwork" : "Artwork preview"}</figcaption>
        </figure>
      </div>
      <div className="grid min-w-0 content-start gap-3 text-sm">
        {artwork.canCrop && artwork.frames?.length && !needsRefresh ? <form key={selection.versionId} onSubmit={renderCrop}>
          <fieldset disabled={Boolean(pending)} className="grid gap-2">
            <legend className="mb-2 font-semibold">Crop and frame</legend>
            <div className="flex flex-wrap gap-x-3 gap-y-2">
              {artwork.frames.map(({ code, name }) => <label key={code} className="flex cursor-pointer items-center gap-1.5">
                <input type="radio" name="shape" value={code} required defaultChecked={code === selection.shape} />{name}
              </label>)}
            </div>
            {controls.map(({ name, label, min, max }) => <label className="grid gap-1" key={name}>
              {label}<input type="range" name={name} min={min} max={max} step="0.05" defaultValue={selection[name]} className="w-full accent-ring-primary" />
            </label>)}
            <button type="submit" className={buttonClass}>{pending === "crop" ? "Rendering crop…" : "Preview crop"}</button>
          </fieldset>
        </form> : null}
        {artwork.writable && !artwork.acceptedVersionId && image && !needsRefresh &&
          (confirming ? <div className="grid gap-2">
            <p>{artwork.shared ? "This confirms the same artwork for both rings linked to this fingerprint."
              : "This confirms the selected artwork for your ring."} You can still adjust the engraving placement.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={buttonClass} disabled={Boolean(pending) || seen !== image}
                onClick={() => void run({ action: "accept", artworkVersionId: selection.versionId, createdAt: selection.createdAt })}>Confirm artwork</button>
              <button type="button" className={buttonClass} onClick={() => setConfirming(false)}>Cancel</button>
            </div>
          </div> : <button type="button" className={buttonClass} disabled={Boolean(pending) || seen !== image}
            onClick={() => setConfirming(true)}>{pending === "accept" ? "Confirming artwork…" : "Use this artwork"}</button>)}
      </div>
    </div>}
    {message && <p role="status" className="wrap-anywhere text-sm text-ring-primary/80">{message}</p>}
  </section>;
}
