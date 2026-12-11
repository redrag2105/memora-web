"use client";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { accountClient } from "@/lib/account-client";
import { accountSourceProcessingViewSchema } from "@/lib/account-source-processing";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { useVisibleStatusCheck } from "./use-visible-status-check";

type Processing = z.output<typeof accountSourceProcessingViewSchema>["processing"];
type View = { state: "idle" | "loading" } | { state: "error"; message: string; retryable: boolean } |
  { state: "ready"; processing: Processing; canUploadSoundwave?: true };

const statusLabels = {
  PENDING: "Waiting for upload",
  ACCEPTED: "Creating your engraving…",
  PROCESSING: "Creating your engraving…",
  READY: "Ready to personalize",
  PROCESSING_FAILED: "Processing failed",
};
const formatTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});
const errorSchema = z.object({ error: z.string() });
const unavailable = "Source processing status is temporarily unavailable. Please try again.";

export function AccountSourceProcessing({ orderId, ringId, versionId, buttonClass, automatic, readyHref, readyLabel, waiting, onOpenStudio, onProcessingFailed, recoveryHref, uploadHref, embedded }: {
  orderId: string; ringId: string; versionId: string; buttonClass: string; automatic?: boolean; readyHref?: string;
  readyLabel?: string; waiting?: string; onOpenStudio?: () => void; onProcessingFailed?: () => void; recoveryHref?: string; uploadHref?: string; embedded?: boolean;
}) {
  const [view, setView] = useState<View>({ state: "idle" });
  const activeRequest = useRef<AbortController | null>(null);
  useEffect(() => () => activeRequest.current?.abort(), []);
  const processing = view.state === "ready" && view.processing.state === "ready" ? view.processing.value : null;
  const ready = processing?.status === "READY";
  const failed = processing?.status === "PROCESSING_FAILED";
  const canUpload = view.state === "ready" && view.canUploadSoundwave && uploadHref;
  const shouldPoll = Boolean(automatic && !ready && !failed && !canUpload && (view.state !== "error" || view.retryable));
  useVisibleStatusCheck(`${orderId}/${ringId}/${versionId}`, shouldPoll, () => readProcessing(view.state !== "idle"), { interval: 1800, maximum: 15_000 });
  useEffect(() => {
    if (ready) onOpenStudio?.();
    if (failed) onProcessingFailed?.();
  }, [ready, failed, onOpenStudio, onProcessingFailed]);

  async function readProcessing(background = false) {
    if (activeRequest.current) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]);
    activeRequest.current = controller;
    if (!background) setView({ state: "loading" });
    const query = new URLSearchParams({ order: orderId, processing: ringId, processingVersion: versionId });
    const request = () => fetch(`/api/account/orders?${query}`, {
      signal, credentials: "same-origin", cache: "no-store", redirect: "error",
    });
    try {
      let response = await request();
      if (response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") {
        signal.throwIfAborted();
        response = await request();
      }
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        setView({ state: "error", message: errorSchema.safeParse(payload).data?.error ?? unavailable,
          retryable: response.status === 429 || response.status >= 500 });
        return;
      }
      const result = accountSourceProcessingViewSchema.parse(payload);
      if (result.orderId !== orderId || result.ringId !== ringId || result.versionId !== versionId) throw new Error(unavailable);
      setView({ state: "ready", processing: result.processing, canUploadSoundwave: result.canUploadSoundwave });
    } catch {
      if (!controller.signal.aborted) setView({ state: "error", message: unavailable, retryable: true });
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  }

  const timestamps = processing && !onOpenStudio ? [
    { label: "Started", time: processing.startedAt },
    { label: "Finished", time: processing.finishedAt },
  ] : [];

  return (
    <section className={onOpenStudio || embedded ? undefined : "mt-4 border-t border-ring-primary/12 pt-4"}>
      {!onOpenStudio && <h4 className="font-semibold">Personalization processing</h4>}
      <div className="min-w-0 text-sm empty:hidden [&:not(:empty)]:mt-2" aria-busy={view.state === "loading"}>
        {(view.state === "loading" || (automatic && view.state === "idle")) && <p role="status">Checking processing status…</p>}
        {view.state === "error" && <p role={shouldPoll ? "status" : "alert"} className="wrap-anywhere">{shouldPoll ? "Reconnecting to check your recording…" : view.message}</p>}
        {view.state === "ready" && !processing && <p role="status">{canUpload ? "Upload a file or record audio for this ring in SoundWave Studio."
          : waiting ?? "Processing status is unavailable for this ring."}</p>}
        {processing && (
          <div role="status">
            <p className="font-medium">{onOpenStudio && (processing.status === "ACCEPTED" || processing.status === "PROCESSING")
              ? "Preparing your recording…" : statusLabels[processing.status]}</p>
            {onOpenStudio && processing.status === "READY" && <p className="mt-1 text-customer-muted">Choose the three seconds and waveform style for this ring.</p>}
            {timestamps.map(({ label, time }) => time && (
              <p className="mt-1 text-ring-primary/75" key={label}>
                {label} <time dateTime={time}>{formatTime.format(new Date(time))}</time> (Vietnam time)
              </p>
            ))}
          </div>
        )}
      </div>
      {ready && readyHref && <StorefrontLink href={readyHref} className={`${buttonClass} mt-3`}>{readyLabel ?? "Personalize engraving"}</StorefrontLink>}
      {canUpload && <StorefrontLink href={canUpload} className={`${buttonClass} mt-3`}>Open SoundWave Studio</StorefrontLink>}
      {processing?.status === "PROCESSING_FAILED" && recoveryHref && <StorefrontLink href={recoveryHref} className={`${buttonClass} mt-3`}>View recording recovery</StorefrontLink>}
      {!automatic && !readyHref && (view.state === "idle" || view.state === "error") && <button type="button" className={`${buttonClass} mt-3`}
        onClick={() => void readProcessing()}>{view.state === "idle" ? "View processing status" : "Try again"}</button>}
    </section>
  );
}
