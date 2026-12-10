"use client";

import { useOrderWritesBlocked } from "./orders/order-write-scope";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { soundwaveRecoveryContext } from "@/lib/account-soundwave-recovery";
import { soundwaveUploadReceipt } from "@/lib/account-soundwave";
import { PrivateSoundwaveTimeline } from "@/components/orders/private-soundwave-timeline";
import { AccountSourceProcessing } from "./account-source-processing";

const endpoint = "/api/account/orders/soundwave-recovery";
const unavailable = "Audio recovery is temporarily unavailable.";
const message = z.object({ error: z.string().max(300) });

export function AccountSoundwaveRecovery({ orderId, ringId, versionId, buttonClass, onDirty, onWriting }: {
  orderId: string; ringId: string; versionId: string; buttonClass: string;
  onDirty?: (dirty: boolean) => void; onWriting?: (writing: boolean) => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [context, setContext] = useState<z.output<typeof soundwaveRecoveryContext>>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [start, setStart] = useState(0);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  const selection = { order: orderId, ring: ringId, version: versionId };
  async function run(segmentStartMs?: number) {
    if (active.current || (segmentStartMs !== undefined && writesBlocked)) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setError("");
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(22_000)]);
    const saving = segmentStartMs !== undefined;
    if (saving) onWriting?.(true);
    try {
      const response = await fetch(saving ? endpoint : `${endpoint}?${new URLSearchParams(selection)}`, {
        credentials: "same-origin", cache: "no-store", redirect: "error", signal,
        ...(saving && { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...selection, revision: context?.revision, segmentStartMs }) }),
      });
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        if (response.status !== 422) setContext(undefined);
        setError(message.safeParse(payload).data?.error ?? unavailable);
      } else if (saving) {
        soundwaveUploadReceipt.parse(payload);
        setContext(undefined);
        setDone(true);
        onDirty?.(false);
      } else {
        const next = soundwaveRecoveryContext.parse(payload);
        setContext(next);
        setStart(next.segmentStartMs);
        onDirty?.(false);
      }
    } catch {
      if (!controller.signal.aborted) {
        if (saving) setContext(undefined);
        setError(saving ? "The retry could not be confirmed. Check the current recording." : unavailable);
      }
    } finally {
      if (active.current === controller) active.current = null;
      if (!controller.signal.aborted) { setPending(false); if (saving) onWriting?.(false); }
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!context) return;
    if (!Number.isSafeInteger(start) || start < 0 || start === context.segmentStartMs || start + 3000 > context.durationMs) {
      setError("Choose a different three-second segment within the recording.");
      return;
    }
    void run(start);
  }

  return <section className="mt-4 min-w-0 border-t border-ring-primary/12 pt-4" aria-label="Recover SoundWave processing" aria-busy={pending}>
    {done ? <AccountSourceProcessing orderId={orderId} ringId={ringId} versionId={versionId} buttonClass={buttonClass} automatic />
      : context ? <form onSubmit={submit} className="grid min-w-0 gap-3 text-sm">
        <p>Choose another three-second segment to process this recording again.</p>
        <PrivateSoundwaveTimeline recording={context.recording} durationMs={context.durationMs} startMs={start} disabled={pending || writesBlocked}
          onChange={(next) => { setStart(next); onDirty?.(next !== context.segmentStartMs); }} />
        <button type="submit" className={buttonClass} disabled={pending || writesBlocked || start === context.segmentStartMs}>{pending ? "Requesting processing…" : "Process new segment"}</button>
      </form> : <button type="button" className={buttonClass} disabled={pending} onClick={() => void run()}>
        {pending ? "Checking recording…" : "Troubleshoot audio processing"}
      </button>}
    {error && <p role="alert" className="mt-2 text-sm wrap-anywhere">{error}</p>}
  </section>;
}
