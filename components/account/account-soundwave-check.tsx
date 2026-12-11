"use client";

import { useEffect, useEffectEvent, useImperativeHandle, useRef, useState, type Ref } from "react";
import { ArrowRight, BookHeart, RotateCcw } from "lucide-react";
import { z } from "zod";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { placementCheckResultSchema, soundwavePlacementCheckInput, soundwavePlacementCheckViewSchema } from "@/lib/account-placement-check";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { parseStudioEngravingStyles } from "@/lib/catalog/studio-engraving";
import { Button } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { SoundwaveTimeline } from "@/components/orders/soundwave-timeline";
import { usePrivateRecording } from "@/components/orders/use-private-recording";
import { useSoundwaveStudioArtwork, type SoundwaveStageArtwork } from "@/components/orders/use-soundwave-studio-artwork";
import { SavedEngravingPreview } from "@/components/orders/saved-engraving-preview";
import { EngravingArAdvice } from "@/components/orders/engraving-ar-advice";
import { SoundwaveEngravingLoading } from "@/components/orders/soundwave-studio-layout";
import { useOrderWritesBlocked } from "./orders/order-write-scope";
import { useVisibleStatusCheck } from "./use-visible-status-check";

type Context = z.output<typeof soundwavePlacementCheckViewSchema>;
type Selection = Pick<Context, "segmentStartMs" | "waveStyle">;
const endpoint = "/api/account/orders/placement-check";
const unavailable = "SoundWave settings could not be loaded. Try again.";
const errorSchema = z.object({ error: z.string().max(300), code: z.string().optional() });
const labels = { CLASSIC: "Classic", HAIRLINE: "Hairline", OSCILLOSCOPE: "Continuous wave" };
const arLabels = {
  TOT: ["Good AR scan quality", "bg-emerald-100 text-emerald-900"],
  DAT: ["Suitable for AR scanning", "bg-emerald-50 text-emerald-900"],
  YEU: ["AR may be difficult to scan", "bg-amber-100 text-amber-900"],
  KHONG_QUET_DUOC: ["Very difficult to scan with AR", "bg-orange-100 text-orange-900"],
  PENDING: ["Checking AR scan quality…", "bg-ring-background-warm text-customer-muted"],
};

export function AccountSoundwaveCheck({ orderId, ringId, versionId, backHref, onStudioDirty, onArtwork, saveRef, onCanSave, onReplaceRecording, onReview, onReviewAvailable }: {
  orderId: string; ringId: string; versionId: string; backHref: string; onStudioDirty: (dirty: boolean) => void;
  onArtwork: (artwork: SoundwaveStageArtwork | undefined) => void;
  saveRef: Ref<{ save: () => Promise<boolean> }>;
  onCanSave: (canSave: boolean) => void;
  onReplaceRecording?: () => void;
  onReview: () => void;
  onReviewAvailable: (value: boolean) => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [context, setContext] = useState<Context>();
  const [selection, setSelection] = useState<Selection>();
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const [pending, setPending] = useState<"load" | "save" | undefined>("load");
  const [locked, setLocked] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [checked, setChecked] = useState<{ key: string; valid: boolean; message?: string; retryable?: boolean }>();
  const [validationAttempt, setValidationAttempt] = useState(0);
  const active = useRef<AbortController>(null);
  const previewRefresh = useRef<string>(undefined);
  const stylesResponse = useCatalogRequest("/api/engraving-examples/soundwave?view=styles");
  const styles = parseStudioEngravingStyles("soundwave", stylesResponse.data)?.options;
  const dirty = Boolean(context && selection && (selection.segmentStartMs !== context.segmentStartMs || selection.waveStyle !== context.waveStyle));
  const hasPendingEdits = dirty || pending === "save";
  useEffect(() => { onStudioDirty(hasPendingEdits); }, [hasPendingEdits, onStudioDirty]);
  const recording = usePrivateRecording(locked ? undefined : context?.recording);
  const audio = context && recording.audio && Math.floor(recording.audio.duration * 1000) >= context.durationMs ? recording.audio : undefined;
  const savedPreview = !locked && !dirty && context?.preview?.ringItemVersionId === versionId ? context.preview : undefined;
  const artwork = useSoundwaveStudioArtwork(selection?.waveStyle ?? "CLASSIC", savedPreview);
  useEffect(() => { onArtwork(artwork); }, [artwork, onArtwork]);
  const validationInput = context?.canSave && selection ? JSON.stringify({
    package: "SOUNDWAVE", orderId, ringId, versionId, revision: context.revision, ...selection,
  }) : undefined;
  const validation = checked?.key === validationInput ? checked : undefined;
  const readCurrent = useEffectEvent(() => { void run(false); });
  useEffect(() => {
    if (!validationInput || dragging || locked || writesBlocked || pending || (context?.hasPlacement && !dirty)) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      let result: z.output<typeof placementCheckResultSchema> | undefined;
      for (let attempt = 0; attempt < 2 && !controller.signal.aborted; attempt++) {
        try {
          const response = await fetch(endpoint, {
            method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
            body: validationInput, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]),
          });
          if (response.ok) { result = placementCheckResultSchema.safeParse(await response.json()).data; break; }
          if (response.status === 409) { readCurrent(); return; }
          if (response.status < 500) break;
        } catch { /* Validation is read-only and can be attempted once more. */ }
      }
      if (!controller.signal.aborted) setChecked({ key: validationInput, valid: result?.valid === true,
        retryable: !result, message: result?.valid ? undefined : result?.violations.join(" ") || "Couldn’t check this selection." });
    }, 400);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [validationInput, validationAttempt, dragging, locked, writesBlocked, pending, context?.hasPlacement, dirty]);
  const renewMedia = useEffectEvent(() => { if (!active.current && !locked && document.visibilityState === "visible") void run(false); });
  useEffect(() => {
    const recording = context?.recording;
    const preview = context?.preview;
    if ((!recording && !preview) || locked) return;
    const key = `${recording?.url ?? ""}/${preview?.svgUrl ?? ""}`;
    const expiresAt = Math.min(recording?.expiresAt ?? Infinity, preview ? Date.now() + preview.expiresInSeconds * 1000 : Infinity);
    const refresh = () => {
      if (document.visibilityState !== "visible" || previewRefresh.current === key || Date.now() < expiresAt - 6000) return;
      previewRefresh.current = key;
      renewMedia();
    };
    const timer = window.setTimeout(refresh, Math.max(0, expiresAt - Date.now() - 5000));
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [context?.recording, context?.preview, locked]);
  const [reconnect, setReconnect] = useState(false);
  useVisibleStatusCheck(`${orderId}/${ringId}/${versionId}`, reconnect, () => run(false).then(() => undefined), { delay: 2200, interval: 4000, maximum: 15_000 });
  const [previewChecks, setPreviewChecks] = useState(0);
  useVisibleStatusCheck(`preview/${versionId}`, Boolean(context?.hasPlacement && !context.preview && !locked && !pending && !dirty && !reconnect && previewChecks < 3),
    async () => {
      await run(false, true);
      setPreviewChecks((checks) => checks + 1);
    }, { delay: 2500, interval: 4000 });
  useEffect(() => {
    const scheduled = new AbortController();
    queueMicrotask(() => { if (!scheduled.signal.aborted) readCurrent(); });
    const refreshSession = () => {
      active.current?.abort();
      active.current = null;
      setContext((previous) => previous && { ...previous, recording: undefined, preview: undefined });
      readCurrent();
    };
    const message = (event: MessageEvent<unknown>) => { if (event.data === accountSessionChanged) refreshSession(); };
    const restored = (event: PageTransitionEvent) => { if (event.persisted) refreshSession(); };
    const channel = getAccountSessionChannel();
    window.addEventListener(accountSessionChanged, refreshSession);
    window.addEventListener("pageshow", restored);
    channel?.addEventListener("message", message);
    return () => {
      scheduled.abort();
      active.current?.abort();
      active.current = null;
      window.removeEventListener(accountSessionChanged, refreshSession);
      window.removeEventListener("pageshow", restored);
      channel?.removeEventListener("message", message);
    };
  }, []);

  async function run(save: boolean, background = false) {
    if (active.current || (save && (writesBlocked || locked || !context?.canSave || !selection || !validation?.valid))) return;
    const controller = new AbortController();
    active.current = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(36_000)]);
    if (!background) {
      setPending(save ? "save" : "load");
      setMessage(undefined);
    }
    const selectionInput = { package: "SOUNDWAVE", orderId, ringId, versionId, revision: context?.revision, ...selection };
    const query = new URLSearchParams({ order: orderId, ring: ringId, version: versionId, package: "SOUNDWAVE" });
    const request = (method: "GET" | "POST" | "PUT", body?: object) => fetch(method === "GET" ? `${endpoint}?${query}` : endpoint, {
      method, signal, cache: "no-store", credentials: "same-origin", redirect: "error",
      ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    let sent = false;
    function failure(response: Response, payload: unknown) {
      const problem = errorSchema.safeParse(payload).data;
      const retryable = ["RING_WAVECODE_RENDER_LIMIT_REACHED", "PROCESSING_WORKER_UNAVAILABLE", "PLACEMENT_INVALID"].includes(problem?.code ?? "");
      if (!save) setReconnect(response.status >= 500 || response.status === 429 || problem?.code === "SOURCE_NOT_READY");
      if (response.status === 409 && !retryable) {
        setContext((previous) => previous && { ...previous, recording: undefined, preview: undefined });
        setLocked(true);
      } else if ([401, 403, 404].includes(response.status)) {
        setContext(undefined);
        setLocked(true);
      } else if (sent && !retryable) setLocked(true);
      setMessage({ text: problem?.error ?? unavailable, error: true });
    }
    try {
      let response: Response;
      if (save) {
        const input = soundwavePlacementCheckInput.safeParse(selectionInput);
        if (!context || !input.success || input.data.segmentStartMs + 3000 > context.durationMs) {
          setMessage({ text: "Choose a three-second segment within your recording.", error: true });
          return;
        }
        sent = true;
        response = await request("PUT", input.data);
      } else {
        response = await request("GET");
        if (response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") response = await request("GET");
      }
      const payload: unknown = await response.json().catch(() => undefined);
      signal.throwIfAborted();
      if (!response.ok) { failure(response, payload); return; }
      const next = soundwavePlacementCheckViewSchema.parse(payload);
      if (save && (!next.hasPlacement || !selection || next.segmentStartMs !== selection.segmentStartMs || next.waveStyle !== selection.waveStyle)) {
        throw new Error("Unconfirmed engraving");
      }
      setContext(next);
      setReconnect(false);
      if (save || !dirty || next.revision !== context?.revision) setSelection({ segmentStartMs: next.segmentStartMs, waveStyle: next.waveStyle });
      setLocked(false);
      if (save) setPreviewChecks(0);
      if (save || (background && next.preview)) setMessage({ text: next.preview ? "Preview ready. Review this engraving before sending it for approval."
        : "Your settings are saved. We’re checking for the finished engraving preview." });
      return true;
    } catch {
      if (!controller.signal.aborted) {
        if (sent) setLocked(true);
        if (!save) setReconnect(true);
        setMessage({ text: sent ? "We couldn’t verify the save. Check the current engraving before saving again." : unavailable, error: true });
      }
    } finally {
      if (active.current === controller) active.current = null;
      if (!background && !controller.signal.aborted) setPending(undefined);
    }
  }

  const readonly = !context?.canSave || locked || writesBlocked;
  const canSave = Boolean(dirty && !readonly && !pending && !dragging && validation?.valid);
  useEffect(() => { onCanSave(canSave); }, [canSave, onCanSave]);
  useImperativeHandle(saveRef, () => ({ save: async () => Boolean(await run(true)) }));
  const ar = context?.arVerdict && arLabels[context.arVerdict];
  const canReview = Boolean(context?.hasPlacement && !dirty && !locked && !pending);
  useEffect(() => { onReviewAvailable(canReview); }, [canReview, onReviewAvailable]);
  const canReplace = onReplaceRecording && !locked && !pending && !writesBlocked;
  return !context || !selection ? <section className="grid gap-3" aria-label="SoundWave settings">
    {message && <p role="alert" className="text-sm text-customer-error">{message.text}</p>}
    {pending && <SoundwaveEngravingLoading />}
    {reconnect && !pending && <p role="status" className="text-sm text-customer-muted">Checking again automatically…</p>}
    {!pending && !reconnect && <Button type="button" variant="customer-secondary" size="customer"
      className="w-fit" onClick={() => void run(false)}>Check settings</Button>}
    {canReplace && <Button type="button" variant="customer-tertiary" size="customer" className="w-fit"
      onClick={onReplaceRecording}>Replace recording</Button>}
  </section> : <section className="grid min-w-0 gap-5" aria-label="SoundWave engraving settings">
      <fieldset className="min-w-0" disabled={readonly || Boolean(pending)}>
        <legend className="text-sm font-semibold">Engraving style</legend>
        <div className="flex flex-wrap gap-x-4 border-b border-ring-primary/20 sm:gap-x-5">
          {(styles ?? Object.entries(labels).map(([code, name]) => ({ code, name }))).map(({ code, name }) => <label key={code}
            className="relative flex min-h-11 cursor-pointer items-center border-b-2 border-transparent text-sm text-customer-muted hover:text-ring-primary has-[:checked]:border-ring-primary has-[:checked]:font-semibold has-[:checked]:text-ring-primary has-[:disabled]:cursor-default has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2">
            <input type="radio" name={`wave-style-${ringId}`} value={code} checked={code === selection.waveStyle} className="sr-only"
              onChange={() => setSelection({ ...selection, waveStyle: code as Context["waveStyle"] })} />
            {name}
          </label>)}
        </div>
      </fieldset>
      <div className="space-y-2">
        <SoundwaveTimeline audio={audio} durationMs={context.durationMs} startMs={selection.segmentStartMs}
          studio onDragging={setDragging} disabled={Boolean(pending)}
          onChange={readonly ? undefined : (segmentStartMs) => setSelection({ ...selection, segmentStartMs })} />
        {!audio && <p role="status" className="text-sm text-customer-muted">
          {recording.loading ? "Loading your recording…" : "Playback is unavailable for this recording."}
        </p>}
      </div>
      <div className="grid gap-2.5 border-t border-ring-primary/15 pt-4">
      {!dirty && !locked && !pending && <div className="grid justify-items-start gap-2 empty:hidden">
        {ar && <p className={`rounded-full px-3 py-1 text-sm ${ar[1]}`} role="status">{ar[0]}</p>}
        <EngravingArAdvice suggestion={context.arAdvice} />
      </div>}
      {message && (message.error || !savedPreview) && <p role={message.error ? "alert" : "status"} className={message.error ? "text-sm text-customer-error" : "text-sm"}>
        {!message.error && previewChecks >= 3 && !savedPreview ? "Your settings are saved. The rendered preview is temporarily unavailable." : message.text}
      </p>}
      {validation?.message && !dragging && <p role="alert" className="text-sm text-customer-error">{validation.message}</p>}
      <div className="flex flex-wrap gap-2">
        {validation?.retryable && !pending && <Button type="button" variant="customer-secondary" size="customer" onClick={() => {
          setChecked(undefined);
          setValidationAttempt((value) => value + 1);
        }}>Try checking selection again</Button>}
        {context.canSave && (dirty || !context.hasPlacement || pending === "save") && <Button type="button" variant="customer-primary" size="customer" pending={pending === "save"}
          pendingLabel="Rendering engraving…" disabled={readonly || dragging || !validation?.valid || pending === "load"} onClick={() => void run(true)}>Try on ring <ArrowRight aria-hidden /></Button>}
        {message?.error && !pending && <Button type="button" variant="customer-tertiary" size="customer" onClick={() => void run(false)}>Try loading settings again</Button>}
        {context.hasPlacement && dirty && !locked && !pending && <Button type="button" variant="customer-tertiary" size="customer" onClick={() => {
          setSelection({ segmentStartMs: context.segmentStartMs, waveStyle: context.waveStyle });
          setMessage(undefined);
        }}>Use saved engraving</Button>}
      </div>
      {savedPreview && <SavedEngravingPreview asset={savedPreview} compact />}
      {(canReview || canReplace) && <div className="grid gap-1" aria-label="Engraving actions" role="group">
        {canReview && <Button type="button" variant="customer-primary" size="customer" className="w-full justify-between gap-3 whitespace-normal text-left" onClick={onReview}>
          Review saved engraving <ArrowRight aria-hidden />
        </Button>}
        <div className="flex flex-wrap items-center gap-x-3 empty:hidden">
          {canReview && context.memoryEnabled && <Button asChild variant="customer-tertiary" size="customer" className="px-1.5 text-sm whitespace-normal">
            <StorefrontLink href={`${backHref}#ring-memory`}><BookHeart aria-hidden /> Open Digital Memory</StorefrontLink>
          </Button>}
          {canReplace && <Button type="button" variant="customer-tertiary" size="customer" className="px-1.5 text-sm whitespace-normal" onClick={onReplaceRecording}>
            <RotateCcw aria-hidden /> Replace recording
          </Button>}
        </div>
      </div>}
      </div>
  </section>;
}
