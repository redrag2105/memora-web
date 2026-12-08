"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { accountClient } from "@/lib/account-client";
import {
  placementCheckResultSchema, soundwavePlacementCheckInput, soundwavePlacementCheckViewSchema,
} from "@/lib/account-placement-check";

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

export function AccountSoundwaveCheck({ orderId, ringId, versionId, buttonClass }: {
  orderId: string; ringId: string; versionId: string; buttonClass: string;
}) {
  const [context, setContext] = useState<Context | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [pending, setPending] = useState<"load" | "check" | "save" | null>(null);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function run(input?: object, save = false) {
    if (active.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setPending(input ? save ? "save" : "check" : "load");
    setFeedback(null);
    const query = new URLSearchParams({ order: orderId, ring: ringId, version: versionId, package: "SOUNDWAVE" });
    const request = () => fetch(input ? endpoint : `${endpoint}?${query}`, {
      signal, cache: "no-store", credentials: "same-origin", redirect: "error",
      ...(input && { method: save ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) }),
    });
    try {
      let response = await request();
      if (!input && response.status === 401 && (await accountClient.session()).state === "signed-in") {
        signal.throwIfAborted();
        response = await request();
      }
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        if (save || [401, 403, 404, 409].includes(response.status)) setContext(null);
        setFeedback({ error: errorSchema.safeParse(payload).data?.error ?? unavailable });
      } else if (input && !save) {
        setFeedback({ result: placementCheckResultSchema.parse(payload) });
      } else {
        setContext(soundwavePlacementCheckViewSchema.parse(payload));
        if (save) setFeedback({ saved: true });
      }
    } catch {
      if (!signal.aborted) {
        if (save) setContext(null);
        setFeedback({ error: save ? "The save could not be confirmed. Reload the ring settings." : unavailable });
      }
    } finally {
      if (active.current === controller) active.current = null;
      if (!signal.aborted) setPending(null);
    }
  }

  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!context) return;
    const data = new FormData(event.currentTarget);
    const start = String(data.get("seconds") ?? "").trim();
    const input = soundwavePlacementCheckInput.safeParse({
      package: "SOUNDWAVE", orderId, ringId, versionId, revision: context.revision,
      segmentStartMs: start ? Math.round(Number(start) * 1000) : NaN,
      waveStyle: data.get("waveStyle"),
    });
    if (!input.success || input.data.segmentStartMs + 3000 > context.durationMs) {
      setFeedback({ error: "Choose a three-second segment within the recording." });
      return;
    }
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    void run(input.data, submitter instanceof HTMLButtonElement && submitter.value === "save");
  }

  return (
    <section className="mt-4 border-t border-ring-primary/12 pt-4" aria-label="SoundWave engraving settings">
      {!context ? (
        <button type="button" disabled={pending !== null} className={buttonClass} onClick={() => void run()}>
          {pending === "load" ? "Loading SoundWave settings…" : "Open SoundWave settings"}
        </button>
      ) : (
        <form key={context.revision} onSubmit={check} onChange={() => setFeedback(null)} aria-busy={pending !== null}>
          <fieldset className="min-w-0" disabled={pending !== null}>
            <legend className="font-semibold">SoundWave engraving settings</legend>
            <p className="mt-1 text-sm text-ring-primary/75">Try a three-second segment and style for this ring.</p>
            <div className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2">
              <label className="min-w-0 text-sm font-medium">
                Segment start (seconds)
                <input className={field} required name="seconds" type="number" min="0" max={(context.durationMs - 3000) / 1000}
                  step="0.001" defaultValue={context.segmentStartMs / 1000} />
              </label>
              <label className="min-w-0 text-sm font-medium">
                Wave style
                <select className={field} name="waveStyle" defaultValue={context.waveStyle}>
                  {Object.entries(styleLabels).map(([style, label]) => <option key={style} value={style}>{label}</option>)}
                </select>
              </label>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="submit" className={buttonClass}>{pending === "check" ? "Checking settings…" : "Check settings"}</button>
              {context.canSave && <button type="submit" value="save" className={buttonClass}>
                {pending === "save" ? "Saving settings…" : "Save to this ring"}
              </button>}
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
