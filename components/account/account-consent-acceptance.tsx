"use client";

import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, FileText } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { PromptSeal } from "./orders/order-seal";
import documentStyles from "./orders/order-folio.module.css";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { acceptanceReview } from "@/lib/account-consent-acceptance";
import { useOrderWritesBlocked } from "./orders/order-write-scope";

const endpoint = "/api/account/orders/consent/accept";
const accepted = z.object({ state: z.literal("accepted") });
const problem = z.object({ error: z.string() });
type Review = z.infer<typeof acceptanceReview>;
type Option = Extract<Review, { state: "ready" }>["options"][number];

function scopeLabel({ ringNumbers }: Option) {
  return `Fingerprint · ${ringNumbers.length === 1 ? "Ring" : "Rings"} ${ringNumbers.join(" and ")}`;
}

export function AccountConsentAcceptance({ orderId, complete, openAfterPayment, refresh }: {
  orderId: string; complete?: boolean; openAfterPayment?: boolean; refresh: () => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [open, setOpen] = useState(false);
  const [review, setReview] = useState<Review>();
  const [selected, setSelected] = useState<string>();
  const [acknowledged, setAcknowledged] = useState<ReadonlySet<string>>(() => new Set());
  const [pending, setPending] = useState<"read" | "save">();
  const [declined, setDeclined] = useState(false);
  const [error, setError] = useState<string>();
  const active = useRef<AbortController | null>(null);
  const offered = useRef(false);
  useEffect(() => () => active.current?.abort(), []);
  const promptKey = `memora:consent-prompt:${orderId}`;
  const offerConsent = useEffectEvent(() => {
    if (offered.current || open || complete) return;
    try { if (sessionStorage.getItem(promptKey)) return; } catch { /* Storage is optional. */ }
    changeOpen(true);
  });
  useEffect(() => {
    if (!openAfterPayment || writesBlocked) return;
    const frame = requestAnimationFrame(() => offerConsent());
    return () => cancelAnimationFrame(frame);
  }, [openAfterPayment, writesBlocked]);

  async function request(proof?: string) {
    if (active.current || (proof && writesBlocked)) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(proof ? "save" : "read");
    setError(undefined);
    try {
      const response = await fetch(proof ? endpoint : `${endpoint}?order=${encodeURIComponent(orderId)}`, {
        credentials: "same-origin", cache: "no-store", redirect: "error",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(18_000)]),
        ...(proof && { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId, proof, acknowledged: true }) }),
      });
      const payload: unknown = await response.json();
      controller.signal.throwIfAborted();
      if (!response.ok) {
        setError(problem.safeParse(payload).data?.error ?? "Consent is temporarily unavailable.");
        return;
      }
      if (proof && review?.state === "ready") {
        accepted.parse(payload);
        const remaining = review.options.filter((option) => option.proof !== proof);
        setDeclined(false);
        setAcknowledged((current) => new Set([...current].filter((item) => item !== proof)));
        setSelected(remaining[0]?.proof);
        setReview(remaining.length ? { ...review, options: remaining } : { state: "complete" });
        if (!remaining.length) setOpen(false);
        refresh();
      } else {
        const current = acceptanceReview.parse(payload);
        setReview(current);
        setSelected(current.state === "ready" ? current.options[0].proof : undefined);
        setAcknowledged(new Set());
        if (current.state === "complete") { setOpen(false); refresh(); }
      }
    } catch {
      if (!controller.signal.aborted) setError(proof
        ? "We couldn’t confirm your consent. Reopen the policy to check the current record."
        : "Consent is temporarily unavailable. Try again.");
    } finally {
      if (active.current === controller) {
        active.current = null;
        setPending(undefined);
      }
    }
  }

  function changeOpen(next: boolean) {
    if (pending === "save") return;
    setOpen(next);
    if (next) {
      offered.current = true;
      try { sessionStorage.setItem(promptKey, "shown"); } catch { /* Storage is optional. */ }
      setReview(undefined);
      setAcknowledged(new Set());
      void request();
    } else {
      active.current?.abort();
      active.current = null;
      setPending(undefined);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selected && acknowledged.has(selected)) void request(selected);
  }

  const options = review?.state === "ready" ? review.options : [];
  const option = options.find(({ proof }) => proof === selected);
  const checked = Boolean(option && acknowledged.has(option.proof));
  const recorded = complete || review?.state === "complete";

  if (recorded && !open) return <p role="status" className="flex items-center gap-2 text-sm font-semibold text-customer-ink">
    <CheckCircle2 size={16} className="shrink-0 text-customer-secondary" aria-hidden /> Personalization consent recorded
  </p>;

  return <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
    <p className="flex-1 text-sm text-customer-muted">
      {declined ? "You haven’t given consent. You can review it again when you’re ready."
        : "Read the consent for your ring before sharing your fingerprint."}
    </p>
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild><Button variant="customer-secondary" size="customer"><FileText size={16} aria-hidden /> Review consent</Button></DialogTrigger>
      <DialogContent appearance="customer" showCloseButton={pending !== "save"}
        className={documentStyles.orderPrompt} overlayClassName={documentStyles.documentOverlay}>
        <PromptSeal kind="consent" />
        <DialogHeader>
          {review?.state === "ready" && option && <p className={documentStyles.promptRef}>{scopeLabel(option)} · Policy {review.policyVersion}</p>}
          <DialogTitle>Fingerprint <em>consent</em></DialogTitle>
          <DialogDescription className="sr-only">Review how Memora will process your fingerprint for the selected rings.</DialogDescription>
        </DialogHeader>
        {pending === "read" && <div role="status" className="grid gap-3 px-5 pt-4 pb-5 sm:px-7" data-loading-region>
          <span className="sr-only">Loading the consent policy…</span>
          <Skeleton className="h-5 w-44" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-4/5" />
        </div>}
        {!option && error && <div className="grid justify-items-start gap-3 px-5 pt-4 pb-5 sm:px-7">
          <p role="alert" className="text-sm text-customer-error">{error}</p>
          <Button variant="customer-secondary" size="customer" onClick={() => void request()}>Try again</Button>
        </div>}
        {review?.state === "unavailable" && <p className="px-5 pt-4 pb-5 text-sm sm:px-7" role="status">
          The current policy is unavailable. <StorefrontLink className="underline underline-offset-2" href="/privacy/biometrics">Read the biometric privacy policy</StorefrontLink>.
        </p>}
        {review?.state === "not-applicable" && <p className="px-5 pt-4 pb-5 text-sm sm:px-7" role="status">Consent is unavailable at the current order stage.</p>}
        {review?.state === "ready" && option && <form onSubmit={submit} className="grid gap-4 pt-4">
          <div className="grid gap-4 px-5 sm:px-7">
            {options.length > 1 && <fieldset disabled={pending === "save"} className="flex flex-wrap gap-2">
              <legend className="mb-2 text-sm font-semibold">Select a consent</legend>
              {options.map((item) => <label key={item.proof} className="flex cursor-pointer items-center gap-2 rounded-lg border border-customer-border/45 px-3 py-2 text-sm has-checked:bg-ring-background-warm">
                <input className="accent-ring-primary" type="radio" name="consent-scope" checked={item.proof === selected}
                  onChange={() => setSelected(item.proof)} />{scopeLabel(item)}
              </label>)}
            </fieldset>}
            <article className="grid gap-2" aria-label={option.content.title}>
              <h3 className="sr-only">{option.content.title}</h3>
              {option.content.paragraphs.map((paragraph, index) => <p className="wrap-anywhere leading-relaxed" key={index}>{paragraph}</p>)}
            </article>
            <label className="flex cursor-pointer items-start justify-center gap-3 text-left font-medium">
              <input className="mt-0.5 size-5 shrink-0 accent-ring-primary" type="checkbox" required checked={checked} disabled={pending === "save"}
                onChange={(event) => {
                  const value = event.target.checked;
                  setAcknowledged((current) => {
                    const next = new Set(current);
                    if (value) next.add(option.proof);
                    else next.delete(option.proof);
                    return next;
                  });
                }} />
              <span>I agree to the processing described above for the selected {option.ringNumbers.length === 1 ? "ring" : "rings"}.</span>
            </label>
            {error && <p role="alert" className="text-sm text-customer-error">{error}</p>}
          </div>
          <DialogFooter>
            <Button type="submit" variant="customer-primary" size="customer" disabled={writesBlocked || !checked}
              pending={pending === "save"} pendingLabel="Recording consent…">Accept consent</Button>
            <Button type="button" variant="customer-secondary" size="customer" disabled={pending === "save"}
              onClick={() => { setDeclined(true); changeOpen(false); }}>Decline for now</Button>
          </DialogFooter>
        </form>}
      </DialogContent>
    </Dialog>
  </div>;
}
