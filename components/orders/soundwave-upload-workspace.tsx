"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { AccountSoundwaveUpload } from "@/components/account/account-soundwave-upload";
import { AccountSoundwaveCheck } from "@/components/account/account-soundwave-check";
import { AccountSourceProcessing } from "@/components/account/account-source-processing";
import { Button, buttonVariants } from "@/components/ui/button";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { soundwaveUploadScopeSchema } from "@/lib/account-soundwave";
import { ringFolioReturn } from "@/lib/orders/order-return";
import { SoundwaveStudioControlsLoading, SoundwaveStudioLayout } from "./soundwave-studio-layout";
import { useSoundwaveStudioArtwork, type SoundwaveStageArtwork } from "./use-soundwave-studio-artwork";
import { StudioDesignReview } from "./studio-design-review";
import type { designPreview } from "@/lib/account-design-review";

const ringSchema = soundwaveUploadScopeSchema.shape.rings.element.extend({ versionId: z.uuid() });
const scopeSchema = soundwaveUploadScopeSchema.extend({ rings: z.array(ringSchema).min(1).max(2),
  orderRings: soundwaveUploadScopeSchema.shape.rings.optional(), reviewStatus: z.string().optional(),
  hasSource: z.literal(true).optional(), canReplaceRecording: z.literal(true).optional() });
type RingChoice = z.output<typeof soundwaveUploadScopeSchema>["rings"][number];
type WorkspaceProps = { orderId: string; ringId: string; backHref: string; versionId?: string; initialReview?: boolean };

export function SoundwaveUploadWorkspace({ orderId, ringId, backHref, versionId, initialReview }: WorkspaceProps) {
  const [selection, setSelection] = useState({ ringId, versionId, initialReview });
  const [rings, setRings] = useState<RingChoice[]>([]);
  const listRings = useCallback((choices: RingChoice[]) => setRings(choices.toSorted((a, b) => a.itemNo - b.itemNo)), []);
  function switchRing(next: string) {
    const query = new URLSearchParams({ upload: next, return: backHref });
    window.history.replaceState(window.history.state, "", `/orders/${orderId}/personalize?${query}`);
    setSelection({ ringId: next, versionId: undefined, initialReview: undefined });
  }
  return <SoundwaveRingWorkspace key={selection.ringId} {...selection} orderId={orderId} backHref={backHref}
    rings={rings} onListRings={listRings} onSwitchRing={switchRing} />;
}

function SoundwaveRingWorkspace({ orderId, ringId, backHref, versionId, initialReview, rings, onListRings, onSwitchRing }: WorkspaceProps & {
  rings: RingChoice[]; onListRings: (value: RingChoice[]) => void; onSwitchRing: (id: string) => void;
}) {
  const [scope, setScope] = useState<z.output<typeof scopeSchema>>();
  const [problem, setProblem] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [scopeCheck, setScopeCheck] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [uploaded, setUploaded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [replacement, setReplacement] = useState<"select" | "processing">();
  const [recordingFailed, setRecordingFailed] = useState(false);
  const [artwork, setArtwork] = useState<SoundwaveStageArtwork>();
  const [canSave, setCanSave] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewing, setReviewing] = useState(Boolean(initialReview));
  const [canReview, setCanReview] = useState(false);
  const [reviewPreview, setReviewPreview] = useState<z.output<typeof designPreview>>();
  const reviewArtwork = useSoundwaveStudioArtwork("CLASSIC", reviewPreview);
  const editor = useRef<{ save: () => Promise<boolean> }>(null);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]);
    const query = new URLSearchParams({ order: orderId, ring: ringId });
    const request = () => fetch(`/api/account/orders/soundwave?${query}`, { signal, credentials: "same-origin", cache: "no-store", redirect: "error" });
    void (async () => {
      try {
        let response = await request();
        if (response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") response = await request();
        signal.throwIfAborted();
        if (!response.ok) {
          if (!versionId) setProblem(response.status === 401 ? "Sign in to add audio to your order."
            : response.status === 409 ? "This ring is not ready for another recording. Check your order for its next step."
              : "Audio Studio is temporarily unavailable.");
          return;
        }
        const next = scopeSchema.parse(await response.json());
        signal.throwIfAborted();
        if (!next.rings.some(({ id }) => id === ringId)) throw new Error("Unexpected ring");
        if (next.orderRings?.some(({ id }) => id === ringId) && new Set(next.orderRings.map(({ id }) => id)).size === next.orderRings.length &&
            new Set(next.orderRings.map(({ itemNo }) => itemNo)).size === next.orderRings.length) onListRings(next.orderRings);
        setProblem("");
        setScope(next);
      } catch { if (!controller.signal.aborted && !versionId) setProblem("Audio Studio is temporarily unavailable."); }
    })();
    return () => controller.abort();
  }, [attempt, scopeCheck, orderId, ringId, versionId, onListRings]);

  const reload = useCallback(() => {
    setProblem("");
    setScope(undefined);
    setDirty(false);
    setUploaded(false);
    setEditing(false);
    setReplacement(undefined);
    setRecordingFailed(false);
    setArtwork(undefined);
    setCanSave(false);
    setCanReview(false);
    setReviewing(false);
    setReviewPreview(undefined);
    setAttempt((current) => current + 1);
  }, []);

  useEffect(() => {
    const channel = getAccountSessionChannel();
    const onMessage = (event: MessageEvent<unknown>) => { if (event.data === accountSessionChanged) reload(); };
    const onRestore = (event: PageTransitionEvent) => { if (event.persisted) reload(); };
    window.addEventListener(accountSessionChanged, reload);
    window.addEventListener("pageshow", onRestore);
    channel?.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener(accountSessionChanged, reload);
      window.removeEventListener("pageshow", onRestore);
      channel?.removeEventListener("message", onMessage);
    };
  }, [reload]);

  const recheckScope = useCallback(() => setScopeCheck((value) => value + 1), []);
  const openEngraving = useCallback(() => {
    setEditing(true);
    setReplacement(undefined);
    setRecordingFailed(false);
    recheckScope();
  }, [recheckScope]);
  const recordingProcessingFailed = useCallback(() => {
    setRecordingFailed(true);
    setReplacement(undefined);
    recheckScope();
  }, [recheckScope]);

  const ringLabel = scope?.rings.map(({ itemNo }) => `Ring ${String(itemNo).padStart(2, "0")}`).join(" · ");
  const ring = scope?.rings.find(({ id }) => id === ringId);
  const inReview = ["SUBMITTED", "IN_REVIEW", "MANAGER_APPROVED"].includes(scope?.reviewStatus ?? "");
  const engravingVersion = !inReview && !replacement && !recordingFailed ? versionId ?? (editing ? ring?.versionId : undefined) : undefined;
  const hasRecording = Boolean(uploaded || scope?.hasSource);
  const folio = ringFolioReturn(backHref, orderId, ringId);
  const replacingRecording = replacement === "select";
  const step = inReview || reviewing ? "review" : engravingVersion ? "engraving" : hasRecording && !replacingRecording ? "processing" : "recording";
  function replaceRecording() {
    if (dirty || !scope?.canReplaceRecording) return;
    setReplacement("select");
    setArtwork(undefined);
    setCanSave(false);
    setCanReview(false);
  }
  const canReplace = !replacement && !dirty && scope?.canReplaceRecording;
  return <SoundwaveStudioLayout orderId={orderId} ringId={ringId} version={versionId} revision={attempt} backHref={backHref}
    onSave={canSave ? async () => Boolean(await editor.current?.save()) : undefined}
    expectedVersion={ring?.versionId}
    ringLabel={ringLabel} dirty={dirty || reviewBusy} artwork={step === "review" ? reviewArtwork ?? artwork : artwork} step={step}
    onRecording={canReplace && step !== "review" ? replaceRecording : undefined}
    onReview={canReview && step === "engraving" && !reviewBusy ? () => setReviewing(true) : undefined}
    onEngraving={step === "review" && !inReview && !reviewBusy ? () => { setReviewing(false); recheckScope(); } : undefined}
    ringNavigation={rings.length > 1 ? (select) => <div role="group" aria-label="Switch rings" className="flex rounded-full border border-customer-border/55 bg-customer-surface/60 p-0.5">
      {rings.map(({ id, itemNo }) => <button key={id} type="button" aria-label={`Ring ${itemNo}`} aria-pressed={id === ringId}
        disabled={uploadBusy || reviewBusy} onClick={() => { if (ringId !== id) select(() => onSwitchRing(id)); }}
        className="min-h-10 min-w-10 cursor-pointer rounded-full px-2 text-xs font-semibold text-customer-muted transition-colors hover:bg-ring-primary/8 hover:text-ring-primary aria-pressed:bg-ring-primary aria-pressed:text-white disabled:cursor-default disabled:opacity-55 sm:px-4 sm:text-sm">
        <span className="hidden min-[500px]:inline">Ring </span>{String(itemNo).padStart(2, "0")}
      </button>)}
    </div> : undefined}>
    {step === "review" ? <StudioDesignReview orderId={orderId} ringId={ringId} versionId={engravingVersion ?? ring?.versionId ?? versionId}
      kind="SOUNDWAVE" backHref={backHref} onWriting={setReviewBusy} onPreview={setReviewPreview} onSwitchRing={onSwitchRing} />
      : engravingVersion ? <AccountSoundwaveCheck key={`${ringId}/${engravingVersion}/${attempt}`} orderId={orderId} ringId={ringId}
      versionId={engravingVersion} backHref={folio} onStudioDirty={setDirty} onArtwork={setArtwork} saveRef={editor} onCanSave={setCanSave}
      onReview={() => setReviewing(true)} onReviewAvailable={setCanReview}
      onReplaceRecording={canReplace ? replaceRecording : undefined} />
      : problem ? <div className="space-y-3 text-sm"><p role="alert" className="text-customer-error">{problem}</p>
        <Button type="button" variant="customer-secondary" size="customer" onClick={reload}>Try again</Button>
      </div> : !scope ? <SoundwaveStudioControlsLoading />
      : step === "processing" && ring ? <AccountSourceProcessing orderId={orderId} ringId={ring.id} versionId={ring.versionId} automatic
        onProcessingFailed={recordingProcessingFailed}
        onOpenStudio={openEngraving} buttonClass={buttonVariants({ variant: "customer-primary", size: "customer" })} />
      : <AccountSoundwaveUpload orderId={orderId} scope={scope} refresh={reload} onDirty={setDirty} onBusy={setUploadBusy} replaceRecording={replacingRecording} onAccepted={() => {
        setUploaded(true);
        setEditing(false);
        setRecordingFailed(false);
        if (replacingRecording) {
          setScope({ ...scope, canReplaceRecording: undefined });
          setReplacement("processing");
        }
      }} />}
    {canReplace && !engravingVersion && step !== "review" && <Button type="button" variant="customer-secondary" size="customer" className="mt-4" onClick={replaceRecording}>Replace recording</Button>}
    {replacingRecording && !dirty && <Button type="button" variant="customer-tertiary" size="customer" className="mt-4"
      onClick={() => setReplacement(undefined)}>Keep current recording</Button>}
  </SoundwaveStudioLayout>;
}
