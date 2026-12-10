"use client";

import { Button, buttonVariants } from "@/components/ui/button";

import { useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { withAccountSessionLock } from "@/lib/account-client";

type Feedback = { kind: "success" | "error"; message: string };
const pin = /^[0-9]{4,6}$/;
const unavailable = "Could not save the PIN. Check the card before trying again.";
const resultSchema = z.object({ success: z.literal(true) });
const errorSchema = z.object({ error: z.string().min(1) });

export function PinField({ label, name }: { label: string; name: string }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      {label}
      <input
        type="password" name={name} inputMode="numeric" pattern="[0-9]{4,6}"
        autoComplete={name === "currentPin" ? "current-password" : "new-password"}
        maxLength={6} required
        className="min-w-0 rounded-xl border border-ring-primary/20 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-ring-primary"
      />
    </label>
  );
}

export function MemoryPinSettings({
  cardId, hasPin, onSaved, onRefresh,
}: {
  cardId: string;
  hasPin: boolean;
  onSaved: () => void;
  onRefresh: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>();
  const inFlight = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const currentPin = String(values.get("currentPin") ?? "");
    const nextPin = String(values.get("pin") ?? "");
    if (!pin.test(nextPin) || (hasPin && !pin.test(currentPin))) {
      setFeedback({ kind: "error", message: "Enter a PIN of 4 to 6 digits." });
      return;
    }
    if (nextPin !== values.get("confirmPin") || (hasPin && currentPin === nextPin)) {
      setFeedback({ kind: "error", message: "Use a different PIN and confirm it exactly." });
      return;
    }
    inFlight.current = true;
    setPending(true);
    setFeedback(undefined);
    const body = hasPin
      ? { action: "change", cardId, currentPin, newPin: nextPin }
      : { action: "setup", cardId, pin: nextPin };
    form.reset();
    try {
      const response = await withAccountSessionLock(() => fetch("/api/account/memory/pin", {
        method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }));
      const payload: unknown = await response.json();
      if (!response.ok) {
        const error = errorSchema.safeParse(payload);
        throw new Error(error.success ? error.data.error : unavailable);
      }
      if (!resultSchema.safeParse(payload).success) throw new Error(unavailable);
      setFeedback({ kind: "success", message: hasPin ? "PIN updated." : "PIN set." });
      onSaved();
    } catch (error) {
      setFeedback({ kind: "error", message: error instanceof Error ? error.message : unavailable });
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return (
    <details className="mt-6 border-t border-ring-primary/12 pt-4">
      <summary className="w-fit cursor-pointer text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring-primary">
        {hasPin ? "Change PIN" : "Set up PIN"}
      </summary>
      <form method="post" onSubmit={submit} className="mt-4 max-w-sm" aria-busy={pending}>
        <fieldset disabled={pending} className="grid gap-3">
          {hasPin && <PinField label="Current PIN" name="currentPin" />}
          <PinField label="New PIN" name="pin" />
          <PinField label="Confirm new PIN" name="confirmPin" />
          <Button
            type="submit"
            variant="customer-primary"
            size="customer"
            pending={pending}
            pendingLabel="Saving PIN…"
            className="w-fit"
          >
            Save PIN
          </Button>
        </fieldset>
      </form>
      {feedback?.kind === "success" && <p role="status" className="mt-3 text-sm">{feedback.message}</p>}
      {feedback?.kind === "error" && (
        <div className="mt-3 text-sm">
          <p role="alert" className="text-red-800">{feedback.message}</p>
          <button type="button" onClick={onRefresh} className={buttonVariants({ variant: "customer-tertiary", size: "customer", className: "mt-2 px-2" })}>Refresh card</button>
        </div>
      )}
    </details>
  );
}
