"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, CircleDot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StandardConfirmation } from "@/components/ui/folio-dialogs";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { PriceAmount } from "@/components/ui/price-amount";
import { cartCheckoutHref } from "@/lib/catalog/studio-retail";
import { actions, decisionFor, designProgressList, validResult, type DesignDecision, type DesignProgress } from "@/lib/catalog/design-progress";
import { formatDateTime } from "@/lib/formatters";
import type { useDesignProgress } from "./use-design-progress";
import styles from "@/components/cart/my-designs.module.css";

const explanation = {
  ready: "Your design is complete. Ask Memora for a price, or make changes before sending it.",
  checking: "A jeweler is checking whether we can craft this design. We’ll let you know if anything else is needed.",
  pricing: "The jeweler has confirmed your design. Memora is preparing your price.",
  clarify: "The jeweler needs a little more information before preparing your quote.",
  rejected: "We can’t craft this version. Start a new design to explore another approach.",
  quoted: "The price covers your ring and selected services. Delivery is calculated separately.",
  expired: "We’ll check the price, materials and lead time again for the same design.",
  declined: "This request is closed. You can start a new design at any time.",
  accepted: "Your quote is accepted. Continue to checkout to review delivery and pay your deposit.",
};

export function DesignNextStep({ progress, owner, label, detail, studio, action, remember, leaving, commerce }: {
  progress?: DesignProgress; owner: string; label: string; detail: string; studio: string; action: string;
  remember: () => void; leaving: boolean; commerce?: Pick<ReturnType<typeof useDesignProgress>, "apply" | "state" | "refresh">;
}) {
  const [confirm, setConfirm] = useState<DesignDecision>();
  const [answer, setAnswer] = useState("");
  const router = useRouter();
  const stage = progress?.stage;
  const checkout = progress?.stage === "accepted" ? cartCheckoutHref(progress.checkoutRings) : undefined;
  const decision: DesignDecision | undefined = stage === "ready" ? "request" : stage === "quoted" ? "accept"
    : stage === "expired" ? "renew" : stage === "clarify" ? "reply" : undefined;
  const closed = stage === "declined" || stage === "rejected";
  async function submit() {
    if (!progress || !confirm || commerce?.state !== "ready") return false;
    const body = decisionFor(progress, confirm, answer.trim(), Date.now());
    if (!body) return false;
    const response = await fetch("/api/account/design-progress", {
      method: "POST", credentials: "same-origin", redirect: "error", cache: "no-store",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    if (!response.ok) return false;
    const result = designProgressList.parse(await response.json());
    const next = result.items[0];
    if (result.owner !== owner || result.items.length !== 1 || !next || !validResult(progress, next, confirm)) return false;
    commerce.apply(next);
    if (next.stage === "accepted") {
      remember();
      router.push(cartCheckoutHref(next.checkoutRings));
    }
    return true;
  }
  return <div className={styles.previewAction}>
    <span className={styles.previewStatus} data-tone={decision ? "warning" : "progress"}><CircleDot aria-hidden />{label}</span>
    {progress && "amount" in progress && <div className={styles.quotePrice}>
      <PriceAmount amount={progress.amount} variant="total" />
      <span>{stage === "expired" ? "Expired" : "Valid until"} {formatDateTime(progress.expiresAt)}</span>
    </div>}
    <p className={styles.stepText}>{stage ? explanation[stage] : detail}</p>
    {progress && "message" in progress && <blockquote className={styles.jewelerNote}>{progress.message}</blockquote>}
    {stage === "clarify" && <textarea className={styles.reply} aria-label="Reply to the jeweler" maxLength={500}
      placeholder="Your reply to the jeweler" value={answer} onChange={event => setAnswer(event.target.value)} />}
    {!leaving && <div className={styles.stepActions}>
      {commerce?.state === "unavailable" && <p role="alert">Couldn’t refresh this quote. <button type="button" onClick={commerce.refresh}>Try again</button></p>}
      {decision && <Button type="button" variant="customer-primary" size="customer" className={styles.exhibitAction}
        onClick={() => setConfirm(decision)} disabled={commerce?.state !== "ready" || (decision === "reply" && !answer.trim())}>
        {actions[decision]}<span className={styles.actionArrow}><ArrowUpRight aria-hidden /></span>
      </Button>}
      {stage === "quoted" && <Button type="button" variant="customer-secondary" size="customer" disabled={commerce?.state !== "ready"} onClick={() => setConfirm("decline")}>Decline quote</Button>}
      {(stage === "checking" || stage === "pricing") && <Button type="button" variant="customer-secondary" size="customer" onClick={commerce?.refresh} disabled={commerce?.state === "loading"}>{commerce?.state === "loading" ? "Updating…" : "Refresh status"}</Button>}
      {(!stage || stage === "ready" || closed || (checkout && commerce?.state === "ready")) && <Button asChild variant={stage === "ready" ? "customer-secondary" : "customer-primary"}
        size="customer" className={stage === "ready" ? undefined : styles.exhibitAction}>
        <StorefrontLink href={checkout ?? (closed ? "/design" : studio)} onNavigate={remember}>
          {checkout ? "Continue to checkout" : closed ? "Start a design" : stage === "ready" ? "Edit in Studio" : action}
          {stage !== "ready" && <span className={styles.actionArrow}><ArrowUpRight aria-hidden /></span>}
        </StorefrontLink>
      </Button>}
    </div>}
    {confirm && <StandardConfirmation open onOpenChange={open => { if (!open) setConfirm(undefined); }}
      title={actions[confirm]} confirmLabel={actions[confirm]} cancelLabel="Go back" destructive={confirm === "decline"}
      description={confirm === "request" ? "Check the size, stones and engraving. Sending locks this version, including any SoundWave, text and fingerprint position. Changes require a new design."
        : confirm === "decline" ? "This will close the quote for this design. You won’t be charged."
        : confirm === "accept" ? "Continue with this locked version. Your deposit is 50% of the product price. No payment is taken here."
        : confirm === "renew" ? "Ask for a new price for this locked version. Your design will stay the same." : "Send your answer without changing the locked design."}
      failureMessage="We couldn’t confirm the change. Refresh the status before trying again." onConfirm={submit} />}
  </div>;
}
