"use client";

import { useEffect, useRef, useState } from "react";
import { cartCheckoutHref, cartSelectionHref } from "@/lib/catalog/studio-retail";
import { notifyCartChanged } from "@/lib/catalog/studio-picker-cart";
import { ArrowUpRight, ShoppingBag } from "lucide-react";
import { PriceAmount } from "@/components/ui/price-amount";
import { PromptSeal } from "./orders/order-seal";
import styles from "./my-designs.module.css";
import { Button } from "@/components/ui/button";
import { StandardConfirmation } from "@/components/ui/folio-dialogs";
import { StorefrontLink } from "@/components/ui/storefront-link";
import {
  decisionFor,
  quoteAction,
  quotedDraft,
  designProgressList,
  validResult,
  type DesignProgress,
} from "@/lib/catalog/design-progress";
import type { useDesignProgress } from "./use-design-progress";

export function DesignNextStep({
  progress,
  title,
  owner,
  detail,
  studio,
  action,
  commerce,
}: {
  title: string;
  progress?: DesignProgress;
  owner: string;
  detail: string;
  studio: string;
  action: string;
  commerce?: Pick<
    ReturnType<typeof useDesignProgress>,
    "apply" | "state" | "refresh"
  >;
}) {
  const [confirm, setConfirm] = useState(false);
  const ready = progress?.stage === "ready";
  const rejected = progress?.stage === "rejected";
  async function submit() {
    if (!progress || !confirm || commerce?.state !== "ready") return false;
    const body = decisionFor(progress, "request");
    if (!body) return false;
    const response = await fetch("/api/account/design-progress", {
      method: "POST",
      credentials: "same-origin",
      redirect: "error",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) return false;
    const result = designProgressList.parse(await response.json());
    const next = result.items[0];
    if (
      result.owner !== owner ||
      result.items.length !== 1 ||
      !next ||
      !validResult(progress, next)
    )
      return false;
    commerce.apply(next);
    return true;
  }
  if (progress?.stage === "quoted") {
    return <PricedDesign key={progress.revision} progress={progress} owner={owner} commerce={commerce} />;
  }
  if (progress?.stage === "expired") {
    return <div data-pool-step=""><p>This quote has expired. Review your design before requesting a new price.</p>
      <div><Button asChild variant="customer-primary" size="customer"><StorefrontLink href={studio}>Review in Studio <ArrowUpRight aria-hidden /></StorefrontLink></Button></div>
    </div>;
  }
  return (
    <div data-pool-step="">
      <p>
        {ready
          ? "Request a quote for this version or make changes in Studio."
          : rejected
            ? progress.message
            : progress
              ? "Your quote will appear here when it’s ready."
              : detail}
      </p>
      <div>
        {ready && (
          <Button
            type="button"
            variant="customer-primary"
            size="customer"
            disabled={commerce?.state !== "ready"}
            onClick={() => setConfirm(true)}
          >
            Request a quote
          </Button>
        )}
        {(!progress || ready || rejected) && (
          <Button
            asChild
            variant={ready ? "customer-secondary" : "customer-primary"}
            size="customer"
          >
            <StorefrontLink href={studio}>
              {rejected
                ? "Revise in Studio"
                : ready
                  ? "Edit in Studio"
                  : action}{" "}
              <ArrowUpRight aria-hidden />
            </StorefrontLink>
          </Button>
        )}
      </div>
      {confirm && (
        <StandardConfirmation
          open
          onOpenChange={setConfirm}
          contentClassName={styles.quotePrompt}
          artwork={<PromptSeal kind="quill" />}
          title={<><span>{title}</span>Request a <em>quote?</em></>}
          confirmLabel="Send request"
          cancelVariant="customer-secondary"
          cancelLabel="Go back"
          description="Check the size, stones and engraving before sending. This version will be locked for review. Your quote will appear in My Designs."
          failureMessage="We couldn’t confirm the change. Refresh the status before trying again."
          onConfirm={submit}
        />
      )}
    </div>
  );
}

function PricedDesign({ progress, owner, commerce }: Pick<Parameters<typeof DesignNextStep>[0], "owner" | "commerce"> & { progress: Extract<DesignProgress, { quoteId: string }> }) {
  const request = useRef<AbortController | null>(null);
  const [pending, setPending] = useState<"add-to-cart" | "buy-now">();
  const [error, setError] = useState(false);
  useEffect(() => () => request.current?.abort(), []);
  async function purchase(decision: "add-to-cart" | "buy-now") {
    if (request.current || commerce?.state !== "ready") return;
    const body = quoteAction(progress, decision, Date.now());
    if (!body) return commerce.refresh();
    const controller = new AbortController();
    request.current = controller;
    setPending(decision);
    setError(false);
    try {
      const response = await fetch("/api/account/design-progress", {
        method: "POST", credentials: "same-origin", redirect: "error", cache: "no-store",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const id = response.ok && quotedDraft(owner, body, await response.json());
      if (controller.signal.aborted) return;
      if (!id || !quoteAction(progress, decision, Date.now())) throw new Error();
      if (decision === "add-to-cart") notifyCartChanged();
      window.location.assign(decision === "buy-now" ? cartCheckoutHref([id], false, "designs") : cartSelectionHref([id]));
    } catch {
      if (controller.signal.aborted) return;
      request.current = null;
      setPending(undefined);
      setError(true);
      void commerce.refresh();
    }
  }
  const disabled = !!pending || commerce?.state !== "ready";
  return (
    <div data-pool-step="">
      <p data-quote-total="">Quoted price <strong><PriceAmount amount={progress.amount} compactCurrency /></strong></p>
      <div>
        <Button variant="customer-primary" size="customer" disabled={disabled} onClick={() => purchase("buy-now")}>
          {pending === "buy-now" ? "Opening checkout…" : "Buy now"} <ArrowUpRight aria-hidden />
        </Button>
        <Button variant="customer-secondary" size="customer" disabled={disabled} onClick={() => purchase("add-to-cart")}>
          {pending === "add-to-cart" ? "Adding…" : "Add to cart"} <ShoppingBag aria-hidden />
        </Button>
      </div>
      {error && <p role="alert">We couldn’t verify this quote. Check your bag before trying again.</p>}
    </div>
  );
}
