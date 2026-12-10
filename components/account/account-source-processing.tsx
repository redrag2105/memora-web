"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { z } from "zod";
import { accountClient } from "@/lib/account-client";
import { accountSourceProcessingViewSchema } from "@/lib/account-source-processing";
import { StorefrontLink } from "@/components/ui/storefront-link";

type Processing = z.output<typeof accountSourceProcessingViewSchema>["processing"];
type View = { state: "idle" | "loading" } | { state: "error"; message: string } |
  { state: "ready"; processing: Processing };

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

export function AccountSourceProcessing({ orderId, ringId, versionId, buttonClass, automatic, readyHref, readyLabel, waiting }: {
  orderId: string; ringId: string; versionId: string; buttonClass: string; automatic?: boolean; readyHref?: string;
  readyLabel?: string; waiting?: string;
}) {
  const [view, setView] = useState<View>({ state: "idle" });
  const activeRequest = useRef<AbortController | null>(null);
  const attempts = useRef(0);
  useEffect(() => () => activeRequest.current?.abort(), []);
  const processing = view.state === "ready" && view.processing.state === "ready" ? view.processing.value : null;
  const shouldPoll = automatic && (view.state === "idle" || processing?.status === "ACCEPTED" || processing?.status === "PROCESSING");
  const poll = useEffectEvent(() => {
    if (document.visibilityState === "visible") void readProcessing(attempts.current++ > 0);
  });
  useEffect(() => {
    if (!shouldPoll || attempts.current >= 16) return;
    const onVisible = () => poll();
    const timer = window.setTimeout(onVisible, view.state === "idle" ? 0 : Math.min(10_000, 1800 * (attempts.current + 1)));
    document.addEventListener("visibilitychange", onVisible);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [shouldPoll, view]);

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
        setView({ state: "error", message: errorSchema.safeParse(payload).data?.error ?? unavailable });
        return;
      }
      const result = accountSourceProcessingViewSchema.parse(payload);
      if (result.orderId !== orderId || result.ringId !== ringId || result.versionId !== versionId) throw new Error(unavailable);
      setView({ state: "ready", processing: result.processing });
    } catch {
      if (!controller.signal.aborted) setView({ state: "error", message: unavailable });
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  }

  const timestamps = processing ? [
    { label: "Started", time: processing.startedAt },
    { label: "Finished", time: processing.finishedAt },
  ] : [];

  return (
    <section className="mt-4 border-t border-ring-primary/12 pt-4">
      <h4 className="font-semibold">Personalization processing</h4>
      <div className="mt-2 min-w-0 text-sm" aria-busy={view.state === "loading"}>
        {view.state === "loading" && <p role="status">Checking processing status…</p>}
        {view.state === "error" && <p role="alert" className="wrap-anywhere">{view.message}</p>}
        {view.state === "ready" && !processing && <p role="status">{waiting ?? "Processing status is unavailable for this ring."}</p>}
        {processing && (
          <div role="status">
            <p className="font-medium">{statusLabels[processing.status]}</p>
            {timestamps.map(({ label, time }) => time && (
              <p className="mt-1 text-ring-primary/75" key={label}>
                {label} <time dateTime={time}>{formatTime.format(new Date(time))}</time> (Vietnam time)
              </p>
            ))}
          </div>
        )}
      </div>
      {processing?.status === "READY" && readyHref ? <StorefrontLink href={readyHref} className={`${buttonClass} mt-3`}>{readyLabel ?? "Personalize engraving"}</StorefrontLink>
        : <button type="button" className={`${buttonClass} mt-3 disabled:cursor-default disabled:opacity-60`}
        disabled={view.state === "loading"} onClick={() => { attempts.current = 0; void readProcessing(); }}>
        {view.state === "ready" || view.state === "error" ? "Refresh processing status" : "View processing status"}
      </button>}
    </section>
  );
}
