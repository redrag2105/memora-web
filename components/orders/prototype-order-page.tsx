"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  CircleDashed,
  CreditCard,
  LockKeyhole,
  Share2,
  Split,
} from "lucide-react";
import { summaryFor } from "@/components/shop/atelier/designer-types";
import { packageLabel } from "@/components/shop-3d/ring-studio-config";
import { MemoraLogo } from "@/components/ui/memora-logo";
import {
  buildStudioGemstoneOptions,
  buildStudioMaterialOptions,
} from "@/lib/catalog/studio-options";
import { formatVND } from "@/lib/formatters";
import { GuestContactFields } from "@/components/account/guest-contact-fields";
import {
  EMPTY_GUEST_CONTACT,
  guestContactIssue,
  normalizeGuestContact,
  saveGuestContact,
} from "@/lib/prototype/guest-contact";
import { getPrototypeProduct } from "@/lib/prototype/catalog";
import {
  clearPrototypeDraft,
  loadPrototypeDraftForOrder,
  type PrototypeDesignDraft,
} from "@/lib/prototype/design-draft";
import {
  loadPrototypeOrderWorkspace,
  orderRequiresSourcePlan,
  savePrototypeOrderWorkspace,
  withPrototypeOrderSourcePlan,
  type PrototypeOrderWorkspace,
} from "@/lib/prototype/order-workspace";
import { estimateProvisionalOrderQuote, loadPrototypeOrderById, ORDER_STORAGE_KEY, placePrototypeOrder, prototypeCertifiedIssue, type PrototypeOrderRecord } from "@/lib/prototype/orders";
import { useCertifiedStock } from "@/lib/prototype/use-certified-stock";
import { RingBenefitSummary } from "@/components/shop/ring-benefit-summary";
import { isAllNoneSelection } from "@/lib/prototype/order-policy";
import { PlainOrderDetail } from "./plain-order-detail";
import { PersonalizedOrderDetail } from "./personalized-order-detail";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

type PrototypeOrderPageProps = {
  orderId: string;
};

export function PrototypeOrderPage({ orderId }: PrototypeOrderPageProps) {
  const [selection, setSelection] = useState<PrototypeDesignDraft | null>(null);
  const [workspace, setWorkspace] = useState<PrototypeOrderWorkspace | null>(
    null,
  );
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [noticeAcknowledgedAt, setNoticeAcknowledgedAt] = useState<string>();
  const [reviewedBenefitsKey, setReviewedBenefitsKey] = useState<string>();
  const [savedOrder, setSavedOrder] = useState<PrototypeOrderRecord | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [placing, setPlacing] = useState(false);
  const certifiedStock = useCertifiedStock();

  useEffect(() => {
    let cancelled = false;
    const refreshOrder = () => {
      if (!cancelled) setSavedOrder(loadPrototypeOrderById(orderId));
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === ORDER_STORAGE_KEY || event.key === null) refreshOrder();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", refreshOrder);
    queueMicrotask(() => {
      if (cancelled) return;
      refreshOrder();
      const storedSelection = loadPrototypeDraftForOrder(orderId);
      setSelection(storedSelection);
      setWorkspace(
        storedSelection
          ? loadPrototypeOrderWorkspace(orderId, storedSelection)
          : null,
      );
      setLoaded(true);
    });
    return () => {
      cancelled = true;
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", refreshOrder);
    };
  }, [orderId]);

  const estimate = useMemo(() => selection ? estimateProvisionalOrderQuote(selection) : null, [selection]);
  const estimatedTotal = estimate?.total ?? 0;

  const updateWorkspace = (
    updater: (current: PrototypeOrderWorkspace) => PrototypeOrderWorkspace,
  ) => {
    setWorkspace((current) => {
      if (!current) return current;
      const next = updater(current);
      savePrototypeOrderWorkspace(orderId, next);
      return next;
    });
  };

  if (!loaded) {
    return (
      <main className="grid min-h-screen place-items-center bg-ring-background text-ring-primary">
        <CircleDashed className="animate-spin text-ring-accent" />
      </main>
    );
  }

  if (savedOrder?.plain) return <PlainOrderDetail key={orderId} record={savedOrder} plain={savedOrder.plain} onChange={setSavedOrder} />;
  if (savedOrder?.personalized) return <PersonalizedOrderDetail key={orderId} record={savedOrder} order={savedOrder.personalized} onChange={setSavedOrder} />;

  const hasMissingProducts = selection?.items.some(
    (item) => !getPrototypeProduct(item.design.productId),
  );

  if (!selection || !workspace || hasMissingProducts) {
    return (
      <main className="grid min-h-screen place-items-center bg-ring-background px-6 text-center text-ring-primary">
        <div>
          <h1 className="font-serif text-4xl">Cart selection not found</h1>
          <p className="mt-3 text-shop-muted">
            Add at least one configured ring before creating an Order.
          </p>
          <Link
            href="/collection"
            className={cn(tw.btnPrimary, "mt-7 inline-flex px-6 py-3")}
          >
            Browse collection
          </Link>
        </div>
      </main>
    );
  }

  const deposit = Math.round(estimatedTotal * 0.3);
  const firstProductId = selection.items[0]?.design.productId;
  const planRequired = orderRequiresSourcePlan(selection);
  const planReady = !planRequired || Boolean(workspace.sourcePlan);
  const contact = workspace.contact ?? EMPTY_GUEST_CONTACT;
  const contactIssue = guestContactIssue(contact);
  const allNone = isAllNoneSelection(selection);
  const fulfillmentIssue = !workspace.fulfillment ? "Choose pickup or home delivery."
    : workspace.fulfillment.method === "DELIVERY" && !workspace.fulfillment.address.trim() ? "Enter your delivery address." : null;
  const deposited = workspace.depositPaid || Boolean(savedOrder);
  const noticeRequired = !allNone && !noticeAcknowledgedAt;
  const hasBenefits = Boolean(estimate && Object.keys(estimate.benefits).length);
  const benefitKey = JSON.stringify([orderId, estimate]);
  const benefitsConfirmed = reviewedBenefitsKey === benefitKey;
  const benefitsRequired = hasBenefits && !benefitsConfirmed;
  const certifiedIssue = prototypeCertifiedIssue(selection, certifiedStock);
  const unavailable = !planReady || Boolean(contactIssue || fulfillmentIssue || certifiedIssue) || noticeRequired || benefitsRequired;

  const chooseSourcePlan = (plan: "shared" | "separate") => {
    if (deposited) return;
    updateWorkspace((current) => withPrototypeOrderSourcePlan(current, plan));
  };

  const confirmCheckout = async () => {
    if (unavailable || deposited || placing) return;
    setCheckoutError(null);
    setPlacing(true);
    try {
      const normalizedContact = normalizeGuestContact(contact);
      const placed = await placePrototypeOrder({
        orderId,
        selection,
        sourcePlan: workspace.sourcePlan,
        contact: normalizedContact,
        fulfillment: workspace.fulfillment,
        personalizationNoticeAcknowledgedAt: noticeAcknowledgedAt,
        benefitsConfirmed,
      });
      setSavedOrder(placed);
      updateWorkspace((current) => ({
        ...current,
        depositPaid: !placed.plain,
        contact: normalizedContact,
      }));
      try {
        saveGuestContact(normalizedContact);
      } catch {
        /* Order retains its contact details if browser preferences cannot be saved. */
      }
      clearPrototypeDraft(selection);
    } catch (error) {
      setCheckoutError(
        error instanceof Error
          ? error.message
          : "Could not save your order. Please try again.",
      );
    } finally {
      setPlacing(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f7f1e8] px-5 py-5 text-ring-primary sm:px-8 lg:px-10">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between rounded-full border border-ring-primary/10 bg-white/65 px-5 py-3 backdrop-blur-xl">
        {deposited ? (
          <span
            className={cn(
              tw.label,
              "inline-flex items-center gap-2 text-shop-muted/55",
            )}
            title="The selection is locked after deposit confirmation"
          >
            <LockKeyhole size={14} />
            Selection locked
          </span>
        ) : (
          <Link
            href={firstProductId ? `/design/${firstProductId}` : "/collection"}
            className={cn(
              tw.label,
              "inline-flex items-center gap-2 text-shop-muted",
            )}
          >
            <ArrowLeft size={14} />
            Edit selection
          </Link>
        )}
        <MemoraLogo size="sm" />
        <Link href="/order-status" className={cn(tw.label, "text-ring-primary")}>My Orders</Link>
      </header>

      <div className="mx-auto grid w-full max-w-6xl gap-6 py-10 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="rounded-3xl border border-ring-primary/10 bg-white/72 p-6 shadow-[0_24px_70px_rgba(10,21,25,0.08)] sm:p-8">
          <p className={cn(tw.label, "text-ring-accent")}>Guest checkout</p>
          <h1 className="mt-4 font-serif text-[clamp(2.5rem,6vw,4.8rem)] leading-[0.92]">
            Provisional
            <span className="block text-ring-accent italic">quote</span>
          </h1>

          <p className="mt-6 text-sm leading-relaxed text-shop-muted">
            Checkout as a guest. We’ll use your contact details for order
            updates.
          </p>

          <div className="mt-7 space-y-3">
            {selection.items.map((item, index) => {
              const product = getPrototypeProduct(item.design.productId)!;
              const materials = buildStudioMaterialOptions(
                product.availableMaterials,
              );
              const gemstones = buildStudioGemstoneOptions(
                product.availableGemstones,
              );
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-ring-primary/9 bg-ring-background/75 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className={cn(tw.label, "text-shop-muted")}>
                        Ring Item {index + 1}
                      </p>
                      <h2 className="mt-1 font-serif text-2xl">
                        {product.name}
                      </h2>
                    </div>
                    <span className="rounded-full bg-ring-accent/12 px-3 py-1.5 text-xs text-ring-primary capitalize">
                      {packageLabel(item.design.package)}
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-shop-muted">
                    Size {item.design.size} ·{" "}
                    {summaryFor(item.design, "material", materials, gemstones)}{" "}
                    ·{" "}
                    {summaryFor(item.design, "gemstone", materials, gemstones)}
                  </p>
                  {estimate?.benefits[item.id] && <div className="mt-3 border-t border-ring-primary/10 pt-3">
                    <RingBenefitSummary benefits={estimate.benefits[item.id]} />
                  </div>}
                </div>
              );
            })}
          </div>

          {selection.items.length === 2 && Boolean(planRequired || workspace.sourcePlan) ? (
            <div className="mt-4 flex items-center justify-between rounded-2xl border border-ring-primary/9 px-4 py-3 text-sm">
              <span className="text-shop-muted">Personalization</span>
              <span className="font-medium">
                {workspace.sourcePlan === "shared"
                  ? `Same ${selection.items[0].design.package} on both rings`
                  : workspace.sourcePlan === "separate"
                    ? "Each ring uses its own personalization"
                    : "Choose shared or separate before the deposit"}
              </span>
            </div>
          ) : null}
        </section>

        <aside className="space-y-6">
          <section className="rounded-3xl border border-ring-primary/10 bg-white/72 p-6 sm:p-8">
            <p className={cn(tw.label, "text-ring-accent")}>Contact details</p>
            <h2 className="mt-3 font-serif text-2xl">How can we reach you?</h2>
            <div className="mt-5">
              <GuestContactFields
                contact={contact}
                disabled={deposited}
                onChange={(nextContact) =>
                  updateWorkspace((current) => ({
                    ...current,
                    contact: nextContact,
                  }))
                }
              />
            </div>
          </section>
          {selection.items.length === 2 && Boolean(planRequired || workspace.sourcePlan) ? (
            <section className="rounded-3xl border border-ring-primary/10 bg-white/72 p-6 shadow-[0_20px_60px_rgba(10,21,25,0.06)] sm:p-8">
              <p className={cn(tw.label, "text-ring-accent")}>
                Personalization plan
              </p>
              {planRequired ? (
                <>
                  <h2 className="mt-3 font-serif text-2xl">
                    One input for both rings, or one for each?
                  </h2>
                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    <PlanButton
                      selected={workspace.sourcePlan === "shared"}
                      disabled={deposited}
                      icon={<Share2 size={18} />}
                      title="Shared"
                      detail="One input for both"
                      onClick={() => chooseSourcePlan("shared")}
                    />
                    <PlanButton
                      selected={workspace.sourcePlan === "separate"}
                      disabled={deposited}
                      icon={<Split size={18} />}
                      title="Separate"
                      detail="One input per ring"
                      onClick={() => chooseSourcePlan("separate")}
                    />
                  </div>
                </>
              ) : (
                <div className="mt-4 flex items-start gap-3 rounded-2xl border border-ring-primary/9 bg-ring-background/65 p-4">
                  <Split
                    size={18}
                    className="mt-0.5 shrink-0 text-ring-accent"
                  />
                  <div>
                    <p className="text-sm font-medium">
                      Separate personalization inputs
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-shop-muted">
                      The rings use different packages, so each automatically
                      needs its own input.
                    </p>
                  </div>
                </div>
              )}
            </section>
          ) : null}

          {!deposited && (
            <fieldset className="min-w-0 rounded-3xl border border-ring-primary/10 bg-white/72 p-6 sm:p-8">
              <legend className="sr-only">Receiving method</legend>
              <h2 className="font-serif text-2xl">How will you receive your order?</h2>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {(["PICKUP", "DELIVERY"] as const).map((method) => (
                  <label key={method} className="flex cursor-pointer items-center gap-2 rounded-2xl border border-ring-primary/15 p-3 text-sm has-checked:border-ring-accent has-checked:bg-ring-accent/10">
                    <input type="radio" name="fulfillment" checked={workspace.fulfillment?.method === method}
                      onChange={() => updateWorkspace((current) => ({
                        ...current, fulfillment: method === "PICKUP" ? { method } : { method, address: "" },
                      }))} className="accent-ring-primary" />
                    {method === "PICKUP" ? "Store pickup" : "Home delivery"}
                  </label>
                ))}
              </div>
              {workspace.fulfillment?.method === "DELIVERY" && (
                <label className="mt-4 block space-y-1 text-sm">
                  <span>Delivery address in Ho Chi Minh City</span>
                  <textarea value={workspace.fulfillment.address} maxLength={300} rows={2} autoComplete="street-address"
                    onChange={(event) => {
                      const address = event.target.value;
                      updateWorkspace((current) => ({ ...current, fulfillment: { method: "DELIVERY", address } }));
                    }} className="w-full min-w-0 rounded-xl border border-ring-primary/15 bg-white p-3" />
                </label>
              )}
            </fieldset>
          )}

          <section className="rounded-3xl border border-ring-primary/10 bg-ring-primary p-6 text-white shadow-[0_24px_70px_rgba(10,21,25,0.16)] sm:p-8">
            <p className={cn(tw.label, "text-ring-accent-soft")}>{allNone ? "Order summary" : "Deposit"}</p>
            <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-sm text-white/55">Estimated Order Total</p>
                <p className="mt-1 font-serif text-3xl">
                  {formatVND(estimatedTotal)}
                </p>
              </div>
              {!allNone && <div className="text-right">
                <p className="text-sm text-white/55">Deposit · 30%</p>
                <p className="mt-1 font-serif text-2xl text-ring-accent-soft">
                  {formatVND(deposit)}
                </p>
              </div>}
            </div>
            {allNone && <p className="mt-3 text-sm leading-relaxed text-white/75">No deposit is due. Review your final quote before production and pay when the atelier confirms your rings are ready.</p>}

            {hasBenefits && !deposited && (
              <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-2xl border border-white/15 bg-white/5 p-4 text-sm leading-relaxed">
                <input type="checkbox" checked={benefitsConfirmed} className="mt-1 shrink-0 accent-ring-accent"
                  onChange={(event) => setReviewedBenefitsKey(event.target.checked ? benefitKey : undefined)} />
                I confirm the care and Digital Memory options shown for my rings.
              </label>
            )}

            {!allNone && !deposited && (
              <div className="mt-6 space-y-3 rounded-2xl border border-white/15 bg-white/5 p-4">
                <h2 className="text-sm font-medium">Personalization notice</h2>
                <p id="personalization-notice" className="text-sm leading-relaxed text-white/80">
                  After payment, we’ll ask for permission to use each fingerprint or recording for the engraving on its assigned rings. Declining permission pauses that personalization. Deposit refunds are handled separately under the applicable policy and your legal rights.
                </p>
                <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
                  <input type="checkbox" checked={Boolean(noticeAcknowledgedAt)} aria-describedby="personalization-notice"
                    onChange={(event) => setNoticeAcknowledgedAt(event.target.checked ? new Date().toISOString() : undefined)}
                    className="mt-1 shrink-0 accent-ring-accent" />
                  I’ve read the personalization notice.
                </label>
              </div>
            )}

            <button
              type="button"
              onClick={confirmCheckout}
              disabled={deposited || unavailable || placing}
              aria-busy={placing}
              className={cn(
                "mt-7 inline-flex w-full items-center justify-center gap-2 rounded-full border px-6 py-3.5 font-sans text-[10px] font-semibold tracking-[0.3em] uppercase transition-all duration-300",
                deposited
                  ? "cursor-default border-emerald-300/35 bg-emerald-200/12 text-emerald-100"
                  : unavailable
                    ? "cursor-not-allowed border-white/12 bg-white/8 text-white/35"
                    : "cursor-pointer border-ring-accent-soft bg-ring-accent text-ring-secondary shadow-[0_12px_32px_rgba(201,173,122,0.28)] hover:-translate-y-0.5 hover:bg-[#dbc291]",
              )}
            >
              {deposited ? (
                <Check size={16} />
              ) : (
                <CreditCard size={16} />
              )}
              {placing ? "Saving order" : deposited
                ? "Deposit confirmed"
                : !planReady
                  ? "Choose a plan first"
                  : contactIssue
                    ? "Complete contact details"
                    : allNone ? "Place order" : "Simulate deposit"}
            </button>
            <p role={checkoutError ? "alert" : undefined} className="mt-3 text-center text-xs leading-relaxed text-white/75">
              {checkoutError ?? certifiedIssue ??
                (!planReady
                  ? "Choose Shared or Separate before paying the deposit."
                  : !deposited && contactIssue
                    ? contactIssue
                    : fulfillmentIssue || (!deposited && benefitsRequired ? "Confirm your care and Digital Memory options to continue." : undefined) ||
                      (allNone || deposited ? undefined : noticeRequired
                      ? "Acknowledge the notice before paying."
                      : "Prototype payment. No payment provider is contacted."))}
            </p>
            {(checkoutError || certifiedIssue) && selection.cartEntries?.length ? (
              <Link href="/cart" className="mt-2 block text-center text-sm text-white underline underline-offset-4">Back to cart</Link>
            ) : null}
          </section>

          {deposited ? (
            <section className="rounded-3xl border border-emerald-700/15 bg-emerald-50/80 p-6 text-emerald-950 shadow-[0_20px_60px_rgba(10,21,25,0.06)] sm:p-8">
              <CheckCircle2 size={28} />
              <p className={cn(tw.label, "mt-5 text-emerald-800")}>
                Next step
              </p>
              <h2 className="mt-3 font-serif text-3xl">
                Your deposit is confirmed
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-emerald-900/70">
                Open My Orders to give permission for each fingerprint or recording, then personalize the rings.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/order-status"
                  className={cn(tw.btnPrimary, "inline-flex px-6 py-3")}
                >
                  View my Orders
                </Link>
                <Link
                  href="/collection"
                  className="inline-flex items-center rounded-full border border-emerald-900/18 px-6 py-3 font-sans text-[10px] tracking-[0.22em] uppercase transition-colors hover:border-emerald-900/45"
                >
                  Design another ring
                </Link>
              </div>
            </section>
          ) : null}
        </aside>
      </div>
    </main>
  );
}

function PlanButton({
  selected,
  disabled,
  icon,
  title,
  detail,
  onClick,
}: {
  selected: boolean;
  disabled: boolean;
  icon: ReactNode;
  title: string;
  detail: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-2xl border p-4 text-left transition-all duration-300 disabled:cursor-default",
        selected
          ? "border-ring-accent bg-ring-accent/12 text-ring-primary"
          : "border-ring-primary/10 bg-ring-background/65 text-shop-muted hover:border-ring-accent/50 hover:text-ring-primary",
      )}
    >
      <span className="shrink-0">{icon}</span>
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="mt-0.5 block text-xs opacity-70">{detail}</span>
      </span>
    </button>
  );
}
