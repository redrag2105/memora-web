"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useOrderWritesBlocked } from "./orders/order-write-scope";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { acceptanceReview } from "@/lib/account-consent-acceptance";

const accepted = z.object({ state: z.literal("accepted") });
const problem = z.object({ error: z.string() });
type Review = z.infer<typeof acceptanceReview>;

export function AccountConsentAcceptance({ orderId, buttonClass, panelClass, refresh }: {
  orderId: string; buttonClass: string; panelClass: string; refresh: () => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [review, setReview] = useState<Review>();
  const [selected, setSelected] = useState<string>();
  const [checked, setChecked] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string>();
  const [error, setError] = useState<string>();
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function request(proof?: string) {
    if (active.current || (proof && writesBlocked)) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setReview(undefined);
    setError(undefined);
    setMessage(undefined);
    const path = "/api/account/orders/consent/accept";
    try {
      const response = await fetch(proof ? path : `${path}?order=${encodeURIComponent(orderId)}`, {
        credentials: "same-origin", cache: "no-store", signal: controller.signal,
        ...(proof && { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId, proof, acknowledged: true }) }),
      });
      const payload: unknown = await response.json();
      controller.signal.throwIfAborted();
      if (!response.ok) {
        setError(problem.safeParse(payload).data?.error ?? "Consent is temporarily unavailable.");
        return;
      }
      if (proof) {
        accepted.parse(payload);
        setMessage("Your consent was recorded.");
        setReview(undefined);
        refresh();
      } else {
        setReview(acceptanceReview.parse(payload));
      }
    } catch {
      if (!controller.signal.aborted) setError(proof
        ? "Consent could not be confirmed. Review the current consent records before trying again."
        : "Consent is temporarily unavailable. Try reviewing it again.");
    } finally {
      active.current = null;
      if (!controller.signal.aborted) {
        setSelected(undefined);
        setChecked(false);
        setPending(false);
      }
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selected && checked) void request(selected);
  }

  const options = review?.state === "ready" ? review.options : [];
  const option = options.find(({ proof }) => proof === selected);

  return <section className={panelClass} aria-label="Review personalization consent" aria-busy={pending}>
    <h3 className="text-lg font-semibold">Personalization consent</h3>
    <p className="mt-1 text-sm text-ring-primary/75">Review what Memora will use for each ring before providing a recording or fingerprint.</p>
    <button type="button" className={`${buttonClass} mt-3`} disabled={pending} onClick={() => void request()}>
      {pending ? "Checking consent…" : "Review consent"}
    </button>
    {message && <p className="mt-3 text-sm" role="status">{message}</p>}
    {error && <p className="mt-3 wrap-anywhere text-sm text-red-800" role="alert">{error}</p>}
    {review?.state === "unavailable" && <p className="mt-3 text-sm" role="status">
      The current policy text is unavailable. <Link className="underline underline-offset-2" href="/privacy/biometrics">View biometric policy details</Link>.
    </p>}
    {review?.state === "not-applicable" && <p className="mt-3 text-sm" role="status">Consent is unavailable at the current order stage.</p>}
    {review?.state === "complete" && <p className="mt-3 text-sm" role="status">Consent is recorded for every ring that needs it.</p>}
    {review?.state === "ready" && <form className="mt-4 grid gap-4" onSubmit={submit}>
      <fieldset disabled={pending} className="grid gap-2">
        <legend className="mb-2 text-sm font-semibold">Choose a personalization consent to review</legend>
        {options.map(({ consentType, ringNumbers, proof }) => <label key={proof} className="flex items-start gap-2 text-sm">
          <input className="mt-1 shrink-0 accent-ring-primary" type="radio" name="consent-scope" checked={selected === proof}
            onChange={() => { setSelected(proof); setChecked(false); }} />
          <span>{consentType === "FINGERPRINT_PROCESSING" ? "Fingerprint" : "SoundWave"} · {ringNumbers.length === 1 ? "Ring" : "Rings"} {ringNumbers.join(" and ")}</span>
        </label>)}
      </fieldset>
      {option && <div className="grid gap-3 rounded-lg border border-ring-primary/10 p-4 text-sm">
        <h4 className="wrap-anywhere font-semibold">{option.content.title}</h4>
        <p className="wrap-anywhere text-ring-primary/75">Policy version {review.policyVersion}</p>
        {option.content.paragraphs.map((paragraph, index) => <p className="wrap-anywhere leading-relaxed" key={index}>{paragraph}</p>)}
        <label className="flex items-start gap-2">
          <input className="mt-1 shrink-0 accent-ring-primary" type="checkbox" required checked={checked} disabled={pending}
            onChange={(event) => setChecked(event.target.checked)} />
          <span>I agree to the processing described above for the selected {option.ringNumbers.length === 1 ? "ring" : "rings"}.</span>
        </label>
        <button type="submit" className={`${buttonClass} w-fit`} disabled={writesBlocked || !checked || pending}>Confirm consent</button>
      </div>}
    </form>}
  </section>;
}
