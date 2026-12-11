"use client";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { accountClient } from "@/lib/account-client";
import { accountSoundwaveSourceViewSchema } from "@/lib/account-soundwave-source";
import { SoundwavePlayback } from "./soundwave-upload-player";

type Source = z.output<typeof accountSoundwaveSourceViewSchema>["source"];
type View = { state: "idle" | "loading" } | { state: "error"; message: string } |
  { state: "ready"; source: Source; sharedSource?: true };

const errorSchema = z.object({ error: z.string() });
const unavailable = "SoundWave source details are temporarily unavailable. Please try again.";
const seconds = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 3 });
const styleLabels = {
  CLASSIC: "Classic",
  HAIRLINE: "Hairline",
  OSCILLOSCOPE: "Oscilloscope",
};

function formatSeconds(ms: number) {
  return `${seconds.format(ms / 1000)} s`;
}

export function AccountSoundwaveSource({ orderId, ringId, versionId, buttonClass, embedded }: {
  orderId: string; ringId: string; versionId: string; buttonClass: string; embedded?: boolean;
}) {
  const [view, setView] = useState<View>({ state: "idle" });
  const activeRequest = useRef<AbortController | null>(null);
  useEffect(() => () => activeRequest.current?.abort(), []);

  async function readSource() {
    if (activeRequest.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    setView({ state: "loading" });
    const query = new URLSearchParams({ order: orderId, wavecode: ringId, wavecodeVersion: versionId });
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
      const result = accountSoundwaveSourceViewSchema.parse(payload);
      if (result.orderId !== orderId || result.ringId !== ringId || result.versionId !== versionId) throw new Error(unavailable);
      setView({ state: "ready", source: result.source, sharedSource: result.sharedSource });
    } catch {
      if (!signal.aborted) setView({ state: "error", message: unavailable });
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  }

  const source = view.state === "ready" ? view.source : null;
  return (
    <section className={embedded ? undefined : "mt-4 border-t border-ring-primary/12 pt-4"}>
      <h4 className="font-semibold">SoundWave source</h4>
      <div className="min-w-0 text-sm empty:hidden [&:not(:empty)]:mt-2" aria-busy={view.state === "loading"}>
        {view.state === "loading" && <p role="status">Loading source details…</p>}
        {view.state === "error" && <p role="alert" className="wrap-anywhere">{view.message}</p>}
        {source?.state === "unavailable" && <p role="status">Source details are unavailable for this ring.</p>}
        {source?.state === "ready" && (
          <div>
            {view.state === "ready" && view.sharedSource && (
              <p className="mb-3">Both rings use this recording. Each ring can have its own engraving settings.</p>
            )}
            <dl className="grid min-w-0 gap-3 sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-ring-primary/75">Recording length</dt>
                <dd className="wrap-anywhere font-medium">{formatSeconds(source.durationMs)}</dd>
              </div>
              {source.styleAccepted && <div className="min-w-0">
                <dt className="text-ring-primary/75">Source segment</dt>
                <dd className="wrap-anywhere font-medium">
                  {formatSeconds(source.segmentStartMs)}–{formatSeconds(source.segmentStartMs + source.segmentDurationMs)}
                </dd>
              </div>}
              {source.styleAccepted && <div className="min-w-0">
                <dt className="text-ring-primary/75">Source style</dt>
                <dd className="wrap-anywhere font-medium">
                  {styleLabels[source.style]} · Accepted
                </dd>
              </div>}
            </dl>
            {source.playbackUrl && <SoundwavePlayback key={source.playbackUrl} src={source.playbackUrl} duration={source.durationMs} />}
          </div>
        )}
      </div>
      <button type="button" className={`${buttonClass} mt-3 disabled:cursor-default disabled:opacity-60`}
        disabled={view.state === "loading"} onClick={() => void readSource()}>
        {view.state === "ready" || view.state === "error" ? "Refresh source details" : "View source details"}
      </button>
    </section>
  );
}
