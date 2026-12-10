"use client";

import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { accountClient } from "@/lib/account-client";
import {
  placementCheckResultSchema, soundwavePlacementCheckInput, soundwavePlacementCheckViewSchema,
} from "@/lib/account-placement-check";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrderWritesBlocked } from "./orders/order-write-scope";

type Context = z.output<typeof soundwavePlacementCheckViewSchema>;
type Result = z.output<typeof placementCheckResultSchema>;
type Feedback = { error: string } | { result: Result } | { saved: true };
const endpoint = "/api/account/orders/placement-check";
const unavailable = "SoundWave settings could not be checked. Try again.";
const errorSchema = z.object({ error: z.string().max(300) });
const field = "mt-1 w-full rounded-lg border border-ring-primary/20 bg-white px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-ring-primary";
const styleLabels = {
  CLASSIC: "Classic", HAIRLINE: "Hairline", OSCILLOSCOPE: "Oscilloscope",
};

const segmentLength = 3000;
function recordingTime(milliseconds: number) {
  const minutes = Math.floor(milliseconds / 60_000);
  return `${minutes}:${((milliseconds % 60_000) / 1000).toFixed(2).padStart(5, "0")}`;
}

export function AccountSoundwaveCheck({ orderId, ringId, versionId, buttonClass, workspace, onDirtyChange, onSaved, onWriting }: {
  orderId: string; ringId: string; versionId: string; buttonClass: string; workspace?: boolean; onDirtyChange?: (dirty: boolean) => void;
  onSaved?: () => Promise<unknown>; onWriting?: (pending: boolean) => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [context, setContext] = useState<Context | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [pending, setPending] = useState<"load" | "check" | "save" | null>(null);
  const [startMs, setStartMs] = useState(0);
  const [style, setStyle] = useState<Context["waveStyle"]>("CLASSIC");
  const [checked, setChecked] = useState<string>();
  const active = useRef<AbortController | null>(null);
  const initialize = useEffectEvent(() => { if (workspace) void run(); });
  useEffect(() => {
    initialize();
    return () => { active.current?.abort(); active.current = null; };
  }, []);

  async function run(input?: z.infer<typeof soundwavePlacementCheckInput>, save = false) {
    if (active.current || (save && writesBlocked)) return;
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setPending(input ? save ? "save" : "check" : "load");
    if (save) onWriting?.(true);
    setFeedback(null);
    setChecked(undefined);
    const query = new URLSearchParams({ order: orderId, ring: ringId, version: versionId, package: "SOUNDWAVE" });
    const request = () => fetch(input ? endpoint : `${endpoint}?${query}`, {
      signal, cache: "no-store", credentials: "same-origin", redirect: "error",
      ...(input && { method: save ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) }),
    });
    try {
      let response = await request();
      if (!input && response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") {
        signal.throwIfAborted();
        response = await request();
      }
      const payload: unknown = await response.json().catch(() => undefined);
      signal.throwIfAborted();
      if (!response.ok) {
        if (save || [401, 403, 404, 409].includes(response.status)) setContext(null);
        setFeedback({ error: errorSchema.safeParse(payload).data?.error ?? unavailable });
      } else if (input && !save) {
        const result = placementCheckResultSchema.parse(payload);
        setFeedback({ result });
        if (result.valid) setChecked(JSON.stringify(input));
      } else {
        const next = soundwavePlacementCheckViewSchema.parse(payload);
        setContext(next);
        setStartMs(next.segmentStartMs);
        setStyle(next.waveStyle);
        onDirtyChange?.(false);
        if (save) {
          setFeedback({ saved: true });
          await onSaved?.();
        }
      }
    } catch {
      if (!signal.aborted) {
        if (save) setContext(null);
        setFeedback({ error: save ? "The save could not be confirmed. Reload the ring settings." : unavailable });
      }
    } finally {
      if (save) onWriting?.(false);
      if (active.current === controller) active.current = null;
      if (!signal.aborted) setPending(null);
    }
  }

  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!context) return;
    const input = soundwavePlacementCheckInput.safeParse({
      package: "SOUNDWAVE", orderId, ringId, versionId, revision: context.revision,
      segmentStartMs: startMs, waveStyle: style,
    });
    if (!input.success || input.data.segmentStartMs + segmentLength > context.durationMs) {
      setFeedback({ error: "Choose a three-second segment within the recording." });
      return;
    }
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const save = submitter instanceof HTMLButtonElement && submitter.value === "save";
    if (save && (!context.canSave || checked !== JSON.stringify(input.data))) return;
    void run(input.data, save);
  }

  function change(nextStart: number, nextStyle: Context["waveStyle"]) {
    setStartMs(nextStart);
    setStyle(nextStyle);
    setChecked(undefined);
    setFeedback(null);
    if (context) onDirtyChange?.(nextStart !== context.segmentStartMs || nextStyle !== context.waveStyle);
  }
  const validStart = context && Number.isFinite(startMs) && startMs >= 0 && startMs + segmentLength <= context.durationMs;

  return (
    <section className="mt-4 border-t border-ring-primary/12 pt-4" aria-label="SoundWave engraving settings">
      {!context && pending === "load" ? <div className="grid gap-3" role="status">
        <span className="sr-only">Loading SoundWave settings…</span>
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-11 w-40" />
      </div> : !context ? (
        <button type="button" disabled={pending !== null} className={buttonClass} onClick={() => void run()}>
          {pending === "load" ? "Loading SoundWave settings…" : "Open SoundWave settings"}
        </button>
      ) : (
        <form key={context.revision} onSubmit={check} aria-busy={pending !== null}>
          <fieldset className="min-w-0" disabled={pending !== null}>
            <legend className="font-semibold">SoundWave engraving settings</legend>
            <p className="mt-1 text-sm text-ring-primary/75">Try a three-second segment and style for this ring.</p>
            <div className="mt-3 grid min-w-0 gap-4">
              <div className="border-y border-customer-border/35 bg-ring-background-warm px-3 py-4 sm:px-5">
                <label className="grid gap-2 text-sm font-semibold">
                  Recording timeline
                  <input type="range" min={0} max={Math.max(0, context.durationMs - segmentLength)} step={1} value={validStart ? startMs : 0}
                    aria-valuetext={validStart ? `${recordingTime(startMs)} to ${recordingTime(startMs + segmentLength)}` : "Choose a valid start"}
                    className="min-h-10 w-full accent-ring-primary" onChange={(event) => change(event.currentTarget.valueAsNumber, style)} />
                </label>
                <div className="flex justify-between gap-2 text-xs text-customer-muted"><span>0:00</span><span>{recordingTime(context.durationMs)}</span></div>
                {validStart && <p className="mt-3 text-sm tabular-nums">Selected segment {recordingTime(startMs)}–{recordingTime(startMs + segmentLength)}</p>}
              </div>
              <label className="min-w-0 text-sm font-medium">
                Segment start (seconds)
                <input className={`${field} max-w-40`} required name="seconds" type="number" min="0" max={(context.durationMs - segmentLength) / 1000}
                  step="0.001" value={Number.isFinite(startMs) ? startMs / 1000 : ""} onChange={(event) =>
                    change(Math.round(event.currentTarget.valueAsNumber * 1000), style)} />
              </label>
              <fieldset className="flex flex-wrap gap-2">
                <legend className="mb-2 text-sm font-medium">Engraving style</legend>
                {Object.entries(styleLabels).map(([value, label]) => <label key={value}
                  className="flex min-h-11 items-center gap-2 border border-customer-border/35 px-3 text-sm has-checked:border-ring-primary has-checked:bg-ring-accent/10">
                  <input type="radio" name="waveStyle" className="accent-ring-primary" value={value} checked={style === value}
                    onChange={() => change(startMs, value as Context["waveStyle"])} />{label}
                </label>)}
              </fieldset>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="submit" variant="customer-secondary" size="customer" pending={pending === "check"} pendingLabel="Checking settings…">Check settings</Button>
              {context.canSave && <Button type="submit" value="save" variant="customer-primary" size="customer" disabled={!checked || writesBlocked}
                pending={pending === "save"} pendingLabel="Saving settings…">Save settings</Button>}
            </div>
          </fieldset>
        </form>
      )}
      {feedback && ("error" in feedback
        ? <p role="alert" className="mt-3 text-sm wrap-anywhere">{feedback.error}</p>
        : (
          <div role="status" className="mt-3 text-sm wrap-anywhere">
            {"saved" in feedback ? "Settings saved to this ring’s draft." : feedback.result.valid ? "These settings passed the check." : (
              <ul className="list-disc space-y-1 pl-4">
                {feedback.result.violations.map((message) => <li key={message}>{message}</li>)}
              </ul>
            )}
          </div>
        ))}
    </section>
  );
}
