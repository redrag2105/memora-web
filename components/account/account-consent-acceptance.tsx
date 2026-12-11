"use client";

import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, FileText, X } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { acceptanceReview } from "@/lib/account-consent-acceptance";
import { useOrderWritesBlocked } from "./orders/order-write-scope";

const endpoint = "/api/account/orders/consent/accept";
const accepted = z.object({ state: z.literal("accepted") });
const problem = z.object({ error: z.string() });
type Review = z.infer<typeof acceptanceReview>;
type Option = Extract<Review, { state: "ready" }>["options"][number];

function scopeLabel({ consentType, ringNumbers }: Option) {
  const kind = consentType === "FINGERPRINT_PROCESSING" ? "Fingerprint" : "SoundWave";
  return `${kind} · ${ringNumbers.length === 1 ? "Ring" : "Rings"} ${ringNumbers.join(" and ")}`;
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
        : "Read the consent for your ring before sharing a recording or fingerprint."}
    </p>
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild><Button variant="customer-secondary" size="customer"><FileText size={16} aria-hidden /> Review consent</Button></DialogTrigger>
      <DialogContent appearance="customer" showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-3xl gap-0 overflow-y-auto overscroll-contain p-0 sm:max-w-3xl sm:p-0" data-lenis-prevent>
        <DialogHeader className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-customer-border/35 bg-ring-background-warm px-5 py-4 sm:px-7">
          <div className="grid min-w-0 gap-2">
            <DialogTitle className="font-serif text-[1.7rem] leading-tight sm:text-3xl">Personalization consent</DialogTitle>
            <DialogDescription>Review how Memora will process the source for the rings listed below.</DialogDescription>
          </div>
          <DialogClose asChild>
            <Button type="button" variant="customer-icon" size="customer-icon" aria-label="Close" disabled={pending === "save"}>
              <X size={17} aria-hidden />
            </Button>
          </DialogClose>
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
            <article className="grid gap-3 rounded-xl border border-customer-border/35 bg-customer-surface px-4 py-4 text-sm sm:px-5">
              <header>
                <h3 className="font-serif text-[1.65rem] leading-tight wrap-anywhere">{option.content.title}</h3>
                <p className="mt-1 text-xs text-customer-muted">{scopeLabel(option)} · Policy {review.policyVersion}</p>
              </header>
              {option.content.paragraphs.map((paragraph, index) => <p className="wrap-anywhere leading-relaxed" key={index}>{paragraph}</p>)}
            </article>
            <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-ring-background-warm p-3 text-sm">
              <input className="mt-1 shrink-0 accent-ring-primary" type="checkbox" required checked={checked} disabled={pending === "save"}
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
          <DialogFooter className="mx-0 mb-0 border-t border-customer-border/35 px-5 py-3 sm:px-7">
            <Button type="button" variant="customer-secondary" size="customer" disabled={pending === "save"}
              onClick={() => { setDeclined(true); changeOpen(false); }}>Decline for now</Button>
            <Button type="submit" variant="customer-primary" size="customer" disabled={writesBlocked || !checked}
              pending={pending === "save"} pendingLabel="Recording consent…">Accept consent</Button>
          </DialogFooter>
        </form>}
      </DialogContent>
    </Dialog>
  </div>;
}
