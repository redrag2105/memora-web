"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Check, Eye, LoaderCircle } from "lucide-react";
import { z } from "zod";
import { designActionResult, designPreviewView, type DesignAction } from "@/lib/account-design-review";
import type { AccountRingHistory } from "@/lib/account-orders";
import { currentRingVersion } from "@/lib/orders/ring-review-context";
import { accountClient } from "@/lib/account-client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useOrderWritesBlocked } from "./orders/order-write-scope";

const endpoint = "/api/account/orders/design-review";
const failure = z.object({ error: z.string().max(300) });
type Preview = z.infer<typeof designPreviewView>["preview"];
type Action = DesignAction["action"];
type PreviewDetails = z.output<typeof designPreviewView>;

export function AccountDesignReview({ order, ring, version, history, design, buttonClass, onRefresh, workspace, onWriting, onPreview }: {
  order: string; ring: string; version: AccountRingHistory["versions"][number];
  history: AccountRingHistory; design: NonNullable<AccountRingHistory["designEdit"]>; buttonClass: string;
  onRefresh: (expectedVersion?: string) => Promise<AccountRingHistory | undefined>; workspace?: boolean; onWriting?: (pending: boolean) => void;
  onPreview?: (value: Preview) => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const active = useRef<AbortController | null>(null);
  const autoPreviewed = useRef<AccountRingHistory | undefined>(undefined);
  const [previewRead, setPreviewRead] = useState<{ asset: Preview; history: AccountRingHistory; details: PreviewDetails }>();
  const asset = previewRead?.history === history ? previewRead.asset : undefined;
  const [loadedAsset, setLoadedAsset] = useState<Preview>();
  const loaded = Boolean(asset && loadedAsset === asset);
  useEffect(() => { if (asset) onPreview?.(asset); }, [asset, onPreview]);
  const [busy, setBusy] = useState<Action | "preview">();
  const [message, setMessage] = useState("");
  const [refreshRequired, setRefreshRequired] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const canSubmit = !design.locked && (version.status === "DRAFT" || version.status === "READY_FOR_REVIEW");
  const canPreview = (canSubmit || Boolean(design.confirmedAt) || ["SUBMITTED", "IN_REVIEW", "MANAGER_APPROVED", "CHANGES_REQUESTED"].includes(version.status ?? ""));
  const initialize = useEffectEvent(() => {
    if (workspace && canPreview && !asset && autoPreviewed.current !== history) void run("preview", true);
  });

  useEffect(() => {
    return () => {
      active.current?.abort();
      active.current = null;
      autoPreviewed.current = undefined;
    };
  }, []);
  useEffect(() => { initialize(); }, [history, refreshRequired, busy, canPreview]);
  useEffect(() => {
    if (!asset) return;
    const timer = window.setTimeout(() => {
      setPreviewRead(undefined);
      setMessage("The engraving preview expired. Open it again to continue.");
    }, (asset.expiresInSeconds - 1) * 1000);
    return () => window.clearTimeout(timer);
  }, [asset]);

  async function recover() {
    if (recovering || active.current) return;
    setRecovering(true);
    const next = await onRefresh();
    const current = next && currentRingVersion(next, order, ring);
    if (current?.id === version.id && next?.designEdit) {
      setMessage("");
      setRefreshRequired(false);
    }
    setRecovering(false);
  }

  async function run(action: "submit" | "preview", automatic = false) {
    if (active.current || refreshRequired) return;
    if (action === "submit" && !canSubmit) return;
    const selection = { order, ring, version: version.id };
    const writes = action !== "preview";
    if (writes && writesBlocked) return;
    const placementHash = asset?.placementHash;
    if (action === "submit" && (!placementHash || !loaded)) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(action);
    if (writes) onWriting?.(true);
    if (!automatic) setMessage("");
    if (action === "preview") {
      autoPreviewed.current = history;
      setPreviewRead(undefined);
    }
    try {
      const request = () => fetch(writes ? endpoint : `${endpoint}?${new URLSearchParams(selection)}`, {
        signal: controller.signal, credentials: "same-origin", cache: "no-store", redirect: "error",
        ...(writes && { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...selection, action, ...(action === "submit" && { placementHash }) }) }),
      });
      let response = await request();
      if (!writes && response.status === 401) {
        const session = await accountClient.recoverSession();
        controller.signal.throwIfAborted();
        if (session.state === "signed-in") response = await request();
      }
      const data: unknown = await response.json().catch(() => undefined);
      controller.signal.throwIfAborted();
      if (!response.ok) {
        setMessage(failure.safeParse(data).data?.error ?? "The design could not be loaded.");
        if ([401, 403, 404, 410].includes(response.status)) {
          setPreviewRead(undefined);
          await onRefresh();
        }
        setRefreshRequired(response.status === 409 || (writes && ([401, 403, 404, 410].includes(response.status) || response.status >= 500)));
        return;
      }
      if (writes) {
        const result = designActionResult.parse(data);
        if (result.version !== version.id) throw new Error("Unexpected version");
        const next = await onRefresh(result.version);
        if (!next || currentRingVersion(next, order, ring)?.id !== result.version) {
          setRefreshRequired(true);
          setMessage("The update was accepted. Refresh the ring to verify the current version.");
        } else {
          setMessage("Your fingerprint has been submitted for crafting.");
        }
        return;
      }
      const details = designPreviewView.parse(data);
      const { preview } = details;
      if (!preview || preview.ringItemVersionId !== version.id) {
        setMessage("The engraving preview is unavailable. Save a placement and try again.");
        return;
      }
      setPreviewRead({ asset: preview, history, details });
    } catch {
      if (controller.signal.aborted) return;
      setRefreshRequired(writes);
      setMessage(writes ? "We couldn’t verify the update. Refresh the ring to check its status." : "The preview couldn’t be loaded. Try again.");
    } finally {
      if (writes) onWriting?.(false);
      if (!controller.signal.aborted) {
        active.current = null;
        setBusy(undefined);
      }
    }
  }

  const details = asset ? previewRead?.details : undefined;
  if (!canPreview) return workspace
    ? <p className="my-4 text-sm text-customer-muted">No engraving is available to review for this version.</p> : null;
  return <section aria-label="Design review" aria-busy={Boolean(busy)}
    className="grid min-w-0 gap-4">
    <div>
      {workspace && <h3 className="font-serif text-2xl font-semibold">Version {version.versionNo} · Fingerprint</h3>}
      {canSubmit ? <p className="mt-1 text-ring-primary/80">Check the scale and rotation. Once submitted, this fingerprint is locked for crafting.</p> :
        <p className="mt-1 flex items-center gap-1.5 text-ring-primary/80"><Check size={15} aria-hidden /> Fingerprint submitted</p>}
    </div>
    {canPreview && !asset && <div className="flex flex-wrap gap-2">
      {canPreview && !asset && <button type="button" className={buttonClass} disabled={Boolean(busy || refreshRequired)}
        onClick={() => void run("preview")}><Eye size={16} aria-hidden /> {busy === "preview" ? "Loading preview…" : "View engraving"}</button>}
    </div>}
    {asset && <figure className="grid gap-3 rounded-lg bg-ring-background-warm p-4 sm:p-5">
      {/* The API returns a private SVG. Load it as an image without Next's shared image cache. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={`${asset.placementHash}/${asset.svgUrl}`} src={asset.svgUrl} referrerPolicy="no-referrer" alt={`Saved engraving for version ${version.versionNo}`}
        className={cn("mx-auto block max-w-full object-contain", workspace ? "max-h-96 min-h-36" : "max-h-56")}
        onLoad={() => setLoadedAsset(asset)} onError={() => {
          setPreviewRead((current) => current?.asset === asset ? undefined : current);
          setMessage("The engraving image couldn’t be loaded. Open it again to try a fresh link.");
        }} />
      <figcaption className="text-ring-primary/75">Saved engraving · Version {version.versionNo}</figcaption>
      {details?.fingerprint && <p className="text-sm text-customer-muted">{details.fingerprint.sizeMm} mm{details.fingerprint.rotationDeg !== undefined && ` · ${details.fingerprint.rotationDeg}° rotation`}</p>}
      {!loaded && <p role="status" className="text-sm">Loading saved engraving…</p>}
      {canSubmit && <Button type="button" variant="customer-primary" size="customer" className="w-fit"
        disabled={!loaded || Boolean(busy || refreshRequired || writesBlocked)} pending={busy === "submit"} pendingLabel="Submitting…"
        onClick={() => void run("submit")}>Submit fingerprint</Button>}
    </figure>}
    {busy && busy !== "preview" && <span role="status" className="flex items-center gap-2"><LoaderCircle size={15} className="motion-safe:animate-spin" aria-hidden /> Updating design…</span>}
    {message && <p role="status" className="wrap-anywhere text-ring-primary/80">{message}</p>}
    {refreshRequired && <button type="button" className={cn(buttonClass, "justify-self-start")} disabled={recovering}
      onClick={() => void recover()}>{recovering ? "Checking ring…" : "Refresh ring"}</button>}
  </section>;
}
