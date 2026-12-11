"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Check, Eye, LoaderCircle } from "lucide-react";
import { z } from "zod";
import { designActionResult, designPreviewView, type DesignAction } from "@/lib/account-design-review";
import type { AccountRingHistory } from "@/lib/account-orders";
import { currentRingVersion } from "@/lib/orders/ring-review-context";
import { accountClient } from "@/lib/account-client";
import { cn } from "@/lib/utils";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { destructiveAction } from "./orders/order-actions";
import { Button } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { useOrderWritesBlocked } from "./orders/order-write-scope";
import { PrivateSoundwaveTimeline } from "@/components/orders/private-soundwave-timeline";
import { recordingTime } from "@/components/orders/soundwave-timeline";

const endpoint = "/api/account/orders/design-review";
const failure = z.object({ error: z.string().max(300) });
type Preview = z.infer<typeof designPreviewView>["preview"];
type Action = DesignAction["action"];
type PreviewDetails = z.output<typeof designPreviewView>;

export function AccountDesignReview({ order, ring, version, history, design, buttonClass, onRefresh, workspace, onWriting, otherSoundwave, onPreview, onVersionChanged, revisionsOnly }: {
  order: string; ring: string; version: AccountRingHistory["versions"][number];
  history: AccountRingHistory; design: NonNullable<AccountRingHistory["designEdit"]>; buttonClass: string;
  onRefresh: (expectedVersion?: string) => Promise<AccountRingHistory | undefined>; workspace?: boolean; onWriting?: (pending: boolean) => void;
  otherSoundwave?: { itemNo: number; href: string; onChoose?: () => void };
  onPreview?: (value: Preview) => void;
  onVersionChanged?: (action: "open" | "discard", version: string) => void;
  revisionsOnly?: boolean;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const active = useRef<AbortController | null>(null);
  const autoPreviewed = useRef<AccountRingHistory | undefined>(undefined);
  const [previewRead, setPreviewRead] = useState<{ asset: Preview; history: AccountRingHistory; details: PreviewDetails }>();
  const asset = previewRead?.history === history ? previewRead.asset : undefined;
  const [loadedAsset, setLoadedAsset] = useState<Preview>();
  const loaded = Boolean(asset && loadedAsset === asset);
  useEffect(() => { if (asset) onPreview?.(asset); }, [asset, onPreview]);
  const [busy, setBusy] = useState<Action | "preview" | "audio">();
  const [confirmation, setConfirmation] = useState<{ action: "open" | "discard"; history: AccountRingHistory }>();
  const pending = confirmation?.history === history ? confirmation.action : undefined;
  const [message, setMessage] = useState("");
  const [refreshRequired, setRefreshRequired] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [submissionReminder, setSubmissionReminder] = useState<typeof otherSoundwave>();
  const canSubmit = !revisionsOnly && !design.locked && (version.status === "DRAFT" || version.status === "READY_FOR_REVIEW");
  const canPreview = !revisionsOnly && (canSubmit || Boolean(design.confirmedAt) || ["SUBMITTED", "IN_REVIEW", "MANAGER_APPROVED", "CHANGES_REQUESTED"].includes(version.status ?? ""));
  const canOpen = !design.locked && (design.canOpenCustomerEdit || design.canOpenRequestedRevision);
  const reviewLocked = version.status === "IN_REVIEW" && !design.locked;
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

  async function run(action: Exclude<Action, "confirm"> | "preview" | "audio", automatic = false) {
    if (active.current || refreshRequired) return;
    if ((action === "submit" && !canSubmit) ||
      (action === "open" && !canOpen) || (action === "discard" && (design.locked || !design.canDiscardDraft))) return;
    const selection = { order, ring, version: version.id, ...(action === "audio" && { audio: "1" }) };
    const writes = action !== "preview" && action !== "audio";
    if (action === "audio" && !asset) return;
    if (writes && writesBlocked) return;
    const placementHash = asset?.placementHash;
    if (action === "submit" && (!placementHash || !loaded)) return;
    const controller = new AbortController();
    active.current = controller;
    setConfirmation(undefined);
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
        if ((action === "open" && result.version === version.id) ||
            (action === "discard" && result.version !== version.parentVersionId) ||
            (action === "submit" && result.version !== version.id)) throw new Error("Unexpected version");
        const next = await onRefresh(result.version);
        if (!next || currentRingVersion(next, order, ring)?.id !== result.version) {
          setRefreshRequired(true);
          setMessage("The update was accepted. Refresh the ring to verify the current version.");
        } else if (action === "submit") {
          setMessage("Your engraving was submitted for review.");
          if (otherSoundwave && next.unfinishedSoundwaveRing?.itemNo === otherSoundwave.itemNo) setSubmissionReminder(otherSoundwave);
        } else if (action === "open" || action === "discard") onVersionChanged?.(action, result.version);
        return;
      }
      const details = designPreviewView.parse(data);
      const { preview } = details;
      if (!preview || preview.ringItemVersionId !== version.id) {
        setMessage("The engraving preview is unavailable. Save a placement and try again.");
        return;
      }
      if (action === "audio") {
        if (preview.placementHash !== asset?.placementHash) {
          setPreviewRead(undefined);
          setMessage("The engraving changed. Open the current design to review it again.");
        } else setPreviewRead({ asset, history, details });
      } else setPreviewRead({ asset: preview, history, details });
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
  if (!canPreview && !canOpen && !design.canDiscardDraft && !design.confirmedAt && !reviewLocked) return workspace
    ? <p className="my-4 text-sm text-customer-muted">No engraving is available to review for this version.</p> : null;
  return <section aria-label="Design review" aria-busy={Boolean(busy)}
    className="grid min-w-0 gap-4">
    <div>
      {workspace && <h3 className="font-serif text-2xl font-semibold">Version {version.versionNo} · {version.personalizationPackage === "SOUNDWAVE" ? "SoundWave" : "Fingerprint"}</h3>}
      {design.confirmedAt ? <p className="mt-1 flex items-center gap-1.5 text-ring-primary/80"><Check size={15} aria-hidden /> Design confirmed</p>
        : version.status === "MANAGER_APPROVED" ? <p className="mt-1 text-ring-primary/80">The Memora team approved this design. Review it with your final quote.</p>
          : canSubmit ? <p className="mt-1 text-ring-primary/80">Save your placement, then check the engraving before sending your design to Memora.</p>
            : version.status === "CHANGES_REQUESTED" ? <p className="mt-1 text-customer-muted">Memora has requested changes to this design.</p>
              : reviewLocked ? <p className="mt-1 text-customer-muted">Memora is reviewing this version. You can revise it after approval, before confirming the design.</p>
                : version.status === "SUBMITTED" && <p className="mt-1 text-customer-muted">Your engraving is waiting for review.</p>}
      {canOpen && design.canOpenCustomerEdit && <p className="mt-1 text-sm text-customer-muted">
        You have one revision left. It counts when you submit the revised design.
      </p>}
    </div>
    {(canOpen || design.canDiscardDraft || (canPreview && !asset)) && <div className="flex flex-wrap gap-2">
      {canPreview && !asset && <button type="button" className={buttonClass} disabled={Boolean(busy || refreshRequired)}
        onClick={() => void run("preview")}><Eye size={16} aria-hidden /> {busy === "preview" ? "Loading preview…" : "View engraving"}</button>}
      {canOpen && <button type="button" className={buttonClass} disabled={Boolean(busy || refreshRequired || writesBlocked)}
        onClick={() => {
          if (design.canOpenRequestedRevision) void run("open");
          else setConfirmation({ action: "open", history });
        }}>{busy === "open" ? "Opening draft…" : design.canOpenRequestedRevision ? "Make requested changes" : "Revise design"}</button>}
      {design.canDiscardDraft && !design.locked && <button type="button" className={destructiveAction} disabled={Boolean(busy || refreshRequired || writesBlocked)}
        onClick={() => setConfirmation({ action: "discard", history })}>Discard draft</button>}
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
      {details?.soundwave && <div className="space-y-2 text-sm text-customer-muted">
        <p>{details.soundwave.waveStyle.toLowerCase().replace(/^./, (value) => value.toUpperCase())} · {recordingTime(details.soundwave.segmentStartMs)} – {recordingTime(details.soundwave.segmentStartMs + 3000)}</p>
        {details.recording && details.durationMs ? <PrivateSoundwaveTimeline recording={details.recording} durationMs={details.durationMs}
          startMs={details.soundwave.segmentStartMs} disabled={Boolean(busy)} /> :
          <Button type="button" variant="customer-secondary" size="customer" disabled={Boolean(busy)} onClick={() => void run("audio")}>
            {busy === "audio" ? "Opening recording…" : "Open recording preview"}
          </Button>}
      </div>}
      {details?.fingerprint && <p className="text-sm text-customer-muted">{details.fingerprint.sizeMm} mm{details.fingerprint.rotationDeg !== undefined && ` · ${details.fingerprint.rotationDeg}° rotation`}</p>}
      {!loaded && <p role="status" className="text-sm">Loading saved engraving…</p>}
      {canSubmit && version.personalizationPackage === "SOUNDWAVE" && <p className="text-ring-primary/75">
        Submitting the original waveform also confirms its style for the recording. You can still use a different segment or style on each ring.
      </p>}
      {canSubmit && <Button type="button" variant="customer-primary" size="customer" className="w-fit"
        disabled={!loaded || Boolean(busy || refreshRequired || writesBlocked)} pending={busy === "submit"} pendingLabel="Submitting…"
        onClick={() => void run("submit")}>Submit design for review</Button>}
    </figure>}
    <AlertDialog open={Boolean(pending)} onOpenChange={(open) => { if (!open) setConfirmation(undefined); }}>
      <AlertDialogContent appearance="customer">
        <AlertDialogTitle>{pending === "open" ? "Revise this ring?" : "Discard this draft?"}</AlertDialogTitle>
        <AlertDialogDescription>{pending === "open"
          ? "You can submit one revision of your own for this ring. Opening or discarding the draft keeps that revision available. Changes requested by Memora are separate."
          : "The earlier design becomes current. This draft stays in version history."}</AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>Back to design</AlertDialogCancel>
          <AlertDialogAction variant={pending === "discard" ? "customer-destructive" : "customer-primary"}
            disabled={Boolean(busy || refreshRequired || writesBlocked)}
            onClick={() => { if (pending) void run(pending); }}>{pending === "open" ? "Open revision draft" : "Discard draft"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <AlertDialog open={Boolean(submissionReminder)} onOpenChange={(open) => { if (!open) setSubmissionReminder(undefined); }}>
      <AlertDialogContent appearance="customer">
        <AlertDialogTitle>One ring submitted</AlertDialogTitle>
        <AlertDialogDescription>Ring {submissionReminder?.itemNo} still needs an engraving. You can work on it now or come back to upload and design it later.</AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>Finish later</AlertDialogCancel>
          {submissionReminder?.onChoose ? <Button type="button" variant="customer-primary" size="customer" onClick={submissionReminder.onChoose}>Design Ring {submissionReminder.itemNo}</Button>
          : submissionReminder && <Button asChild variant="customer-primary" size="customer">
            <StorefrontLink href={submissionReminder.href}>Design Ring {submissionReminder.itemNo}</StorefrontLink>
          </Button>}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    {busy && busy !== "preview" && busy !== "audio" && <span role="status" className="flex items-center gap-2"><LoaderCircle size={15} className="motion-safe:animate-spin" aria-hidden /> Updating design…</span>}
    {message && <p role="status" className="wrap-anywhere text-ring-primary/80">{message}</p>}
    {refreshRequired && <button type="button" className={cn(buttonClass, "justify-self-start")} disabled={recovering}
      onClick={() => void recover()}>{recovering ? "Checking ring…" : "Refresh ring"}</button>}
  </section>;
}
