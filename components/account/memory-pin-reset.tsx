"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { PinField } from "@/components/account/memory-pin-settings";
import { withAccountSessionLock } from "@/lib/account-client";
import { memoryPinResetChallenge, memoryPinResetInput, memoryPinResetResult, type MemoryPinResetAction } from "@/lib/memory-pin-reset";

const errorResponse = z.object({ error: z.string().min(1).max(250), code: z.string().optional() });
const button = "w-fit cursor-pointer rounded-full border border-ring-primary/25 px-4 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring-primary disabled:opacity-60";
const unknownDelivery = "We could not confirm delivery of a reset code. Wait before requesting another email.";
const unknownReset = "We could not confirm whether the PIN changed. Check the new PIN before starting another reset.";
type Challenge = { id: string; maskedEmail: string; expiresAt: number };
type Feedback = { message: string; error?: boolean; refresh?: boolean };

export function MemoryPinReset({ cardId, onSaved, onRefresh }: { cardId: string; onSaved: () => void; onRefresh: () => void }) {
  const active = useRef<AbortController | null>(null);
  const codeField = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<MemoryPinResetAction["action"] | null>(null);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [waitUntil, setWaitUntil] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (!waitUntil) return;
    const timer = window.setTimeout(() => setWaitUntil(0), Math.max(0, waitUntil - Date.now()));
    return () => window.clearTimeout(timer);
  }, [waitUntil]);
  useEffect(() => {
    if (!challenge) return;
    codeField.current?.focus();
    const timer = window.setTimeout(() => {
      setChallenge(null);
      setFeedback({ error: true, message: "This reset code has expired. Request a new code." });
    }, Math.max(0, challenge.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [challenge]);

  async function send(action: MemoryPinResetAction) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    const requesting = action.action === "reset-challenge";
    setPending(action.action);
    setFeedback(null);
    try {
      const response = await withAccountSessionLock(() => {
        signal.throwIfAborted();
        return fetch("/api/account/memory/pin", {
          method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error", signal,
          headers: { "Content-Type": "application/json" }, body: JSON.stringify(action),
        });
      });
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        const failure = errorResponse.parse(payload);
        if (requesting ? failure.code === "uncertain" : failure.code !== "invalid-code") setChallenge(null);
        setFeedback({ message: failure.error, error: true, refresh: [401, 404, 409].includes(response.status) });
        return;
      }
      if (requesting) {
        const result = memoryPinResetChallenge.parse(payload);
        const now = Date.now();
        setChallenge({ id: result.challengeId, maskedEmail: result.maskedEmail, expiresAt: now + result.expiresInSeconds * 1000 });
        setWaitUntil(now + result.retryAfterSeconds * 1000);
        setFeedback({ message: "Reset code requested. Check your email." });
      } else {
        memoryPinResetResult.parse(payload);
        setChallenge(null);
        setFeedback({ message: "Your PIN was reset." });
        onSaved();
      }
    } catch {
      if (signal.aborted) return;
      setChallenge(null);
      setFeedback({ message: requesting ? unknownDelivery : unknownReset, error: true });
    } finally {
      if (active.current === controller) {
        active.current = null;
        if (!signal.aborted) setPending(null);
      }
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!challenge || active.current) return;
    if (challenge.expiresAt <= Date.now()) {
      setChallenge(null);
      setFeedback({ error: true, message: "This reset code has expired. Request a new code." });
      return;
    }
    const form = event.currentTarget;
    const fields = new FormData(form);
    const action = memoryPinResetInput.safeParse({
      action: "reset", cardId, challengeId: challenge.id, otp: fields.get("otp"), newPin: fields.get("newPin"),
    });
    if (!action.success || fields.get("confirmPin") !== action.data.newPin) {
      setFeedback({ error: true, message: "Enter the six-digit code and confirm a PIN of 4 to 6 digits." });
      return;
    }
    form.reset();
    void send(action.data);
  }

  return (
    <details>
      <summary className="w-fit cursor-pointer text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring-primary">
        Forgot PIN?
      </summary>
      <div className="mt-4 max-w-sm space-y-3" aria-busy={pending !== null}>
        {challenge ? <p className="text-sm wrap-anywhere">Enter the six-digit code emailed to {challenge.maskedEmail}.</p> :
          <p className="text-sm">Request a reset code at your verified account email.</p>}
        <button type="button" className={button} disabled={pending !== null || waitUntil > 0 || feedback?.refresh}
          onClick={() => void send({ action: "reset-challenge", cardId })}>
          {pending === "reset-challenge" ? "Requesting code…" : challenge ? "Send a new code" : "Send reset code"}
        </button>
        {challenge && <form key={challenge.id} method="post" onSubmit={submit}>
          <fieldset disabled={pending !== null || feedback?.refresh} className="grid gap-3">
            <label className="grid gap-1.5 text-sm font-medium">
              Email code
              <input ref={codeField} type="password" name="otp" inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code"
                maxLength={6} required className="min-w-0 rounded-xl border border-ring-primary/20 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-ring-primary" />
            </label>
            <PinField label="New PIN" name="newPin" />
            <PinField label="Confirm new PIN" name="confirmPin" />
            <button type="submit" className={`${button} bg-ring-primary text-white`}>
              {pending === "reset" ? "Resetting PIN…" : "Reset PIN"}
            </button>
          </fieldset>
        </form>}
        {feedback && <p role={feedback.error ? "alert" : "status"} className={feedback.error ? "text-sm text-red-800" : "text-sm"}>
          {feedback.message}
        </p>}
        {feedback?.refresh && <button type="button" className={button} onClick={onRefresh}>Refresh card</button>}
      </div>
    </details>
  );
}
