"use client";

import { useOrderWritesBlocked } from "./orders/order-write-scope";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { soundwaveRecoveryContext } from "@/lib/account-soundwave-recovery";

const endpoint = "/api/account/orders/soundwave-recovery";
const unavailable = "Audio recovery is temporarily unavailable.";
const message = z.object({ error: z.string().max(300) });
const receipt = z.object({ status: z.enum(["ACCEPTED", "PROCESSING", "READY"]) });

export function AccountSoundwaveRecovery({ orderId, ringId, versionId, buttonClass }: {
  orderId: string; ringId: string; versionId: string; buttonClass: string;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [context, setContext] = useState<z.output<typeof soundwaveRecoveryContext>>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  const selection = { order: orderId, ring: ringId, version: versionId };
  async function run(segmentStartMs?: number) {
    if (active.current || (segmentStartMs !== undefined && writesBlocked)) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setError("");
    const { signal } = controller;
    const saving = segmentStartMs !== undefined;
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
        receipt.parse(payload);
        setContext(undefined);
        setDone(true);
      } else {
        setContext(soundwaveRecoveryContext.parse(payload));
      }
    } catch {
      if (!signal.aborted) {
        if (saving) setContext(undefined);
        setError(saving ? "The retry could not be confirmed. Check the current recording." : unavailable);
      }
    } finally {
      if (active.current === controller) active.current = null;
      if (!signal.aborted) setPending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!context) return;
    const seconds = String(new FormData(event.currentTarget).get("start") ?? "").trim();
    const start = seconds ? Math.round(Number(seconds) * 1000) : NaN;
    if (!Number.isSafeInteger(start) || start < 0 || start === context.segmentStartMs || start + 3000 > context.durationMs) {
      setError("Choose a different three-second segment within the recording.");
      return;
    }
    void run(start);
  }

  return <section className="mt-4 min-w-0 border-t border-ring-primary/12 pt-4" aria-label="Recover SoundWave processing" aria-busy={pending}>
    {done ? <p role="status" className="text-sm">Processing was requested. Refresh the source details to check progress.</p>
      : context ? <form onSubmit={submit} className="grid min-w-0 justify-items-start gap-3 text-sm">
        <p className="wrap-anywhere">Processing failed for the segment starting at {context.segmentStartMs / 1000} seconds.</p>
        <label className="grid min-w-0 max-w-full gap-1 font-medium">
          Start of the new three-second segment (seconds)
          <input className="min-w-0 max-w-full rounded-lg border border-ring-primary/20 bg-white px-3 py-2 text-base focus-visible:outline-2"
            type="number" name="start" min="0" max={(context.durationMs - 3000) / 1000} step="0.001" required disabled={pending} />
        </label>
        <button type="submit" className={buttonClass} disabled={pending || writesBlocked}>{pending ? "Requesting processing…" : "Process new segment"}</button>
      </form> : <button type="button" className={buttonClass} disabled={pending} onClick={() => void run()}>
        {pending ? "Checking recording…" : "Troubleshoot audio processing"}
      </button>}
    {error && <p role="alert" className="mt-2 text-sm wrap-anywhere">{error}</p>}
  </section>;
}
