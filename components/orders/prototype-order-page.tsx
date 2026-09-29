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
  ShieldCheck,
  Split,
} from "lucide-react";
import { summaryFor } from "@/components/shop/atelier/designer-types";
import { BioringLogo } from "@/components/ui/bioring-logo";
import {
  buildStudioGemstoneOptions,
  buildStudioMaterialOptions,
  estimateCatalogDesignPrice,
} from "@/lib/catalog/studio-options";
import { formatVND } from "@/lib/formatters";
import {
  getPrototypeCustomerSession,
  type PrototypeCustomerSession,
} from "@/lib/prototype/auth";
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
import { saveDepositedPrototypeOrder } from "@/lib/prototype/orders";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

type PrototypeOrderPageProps = {
  orderId: string;
};

export function PrototypeOrderPage({ orderId }: PrototypeOrderPageProps) {
  const [selection, setSelection] = useState<PrototypeDesignDraft | null>(null);
  const [workspace, setWorkspace] = useState<PrototypeOrderWorkspace | null>(
    null,
  );
  const [session, setSession] = useState<PrototypeCustomerSession | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const storedSelection = loadPrototypeDraftForOrder(orderId);
      setSelection(storedSelection);
      setWorkspace(
        storedSelection
          ? loadPrototypeOrderWorkspace(orderId, storedSelection)
          : null,
      );
      setSession(getPrototypeCustomerSession());
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  const estimatedTotal = useMemo(() => {
    if (!selection) return 0;
    return selection.items.reduce((total, item) => {
      const product = getPrototypeProduct(item.design.productId);
      if (!product) return total;
      return (
        total +
        estimateCatalogDesignPrice(
          product.basePrice,
          item.design,
          buildStudioMaterialOptions(product.availableMaterials),
          buildStudioGemstoneOptions(product.availableGemstones),
          product.baseMaterialId,
        )
      );
    }, 0);
  }, [selection]);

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

  const chooseSourcePlan = (plan: "shared" | "separate") => {
    if (workspace.depositPaid) return;
    updateWorkspace((current) => withPrototypeOrderSourcePlan(current, plan));
  };

  const confirmDeposit = () => {
    if (!planReady || workspace.depositPaid) return;
    updateWorkspace((current) => ({ ...current, depositPaid: true }));
    saveDepositedPrototypeOrder({
      orderId,
      selection,
      total: estimatedTotal,
      sourcePlan: workspace.sourcePlan,
    });
    clearPrototypeDraft(selection);
  };

  return (
    <main className="min-h-screen bg-[#f7f1e8] px-5 py-5 text-ring-primary sm:px-8 lg:px-10">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between rounded-full border border-ring-primary/10 bg-white/65 px-5 py-3 backdrop-blur-xl">
        {workspace.depositPaid ? (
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
        <BioringLogo size="sm" />
        <span className={cn(tw.label, "text-ring-accent")}>MF-02</span>
      </header>

      <div className="mx-auto grid w-full max-w-6xl gap-6 py-10 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="rounded-3xl border border-ring-primary/10 bg-white/72 p-6 shadow-[0_24px_70px_rgba(10,21,25,0.08)] sm:p-8">
          <p className={cn(tw.label, "text-ring-accent")}>Order created</p>
          <h1 className="mt-4 font-serif text-[clamp(2.5rem,6vw,4.8rem)] leading-[0.92]">
            Provisional
            <span className="block text-ring-accent italic">quote</span>
          </h1>

          <div className="mt-8 flex items-center gap-3 rounded-2xl border border-emerald-700/15 bg-emerald-50/70 p-4 text-emerald-900">
            <ShieldCheck size={20} />
            <div>
              <p className="text-sm font-medium">Customer logged in</p>
              <p className="text-xs opacity-70">
                {session?.email ?? "Prototype customer session"}
              </p>
            </div>
          </div>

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
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className={cn(tw.label, "text-shop-muted")}>
                        Ring Item {index + 1}
                      </p>
                      <h2 className="mt-1 font-serif text-2xl">
                        {product.name}
                      </h2>
                    </div>
                    <span className="rounded-full bg-ring-accent/12 px-3 py-1.5 text-xs text-ring-primary capitalize">
                      {item.design.package}
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-shop-muted">
                    Size {item.design.size} ·{" "}
                    {summaryFor(item.design, "material", materials, gemstones)}{" "}
                    ·{" "}
                    {summaryFor(item.design, "gemstone", materials, gemstones)}
                  </p>
                </div>
              );
            })}
          </div>

          {selection.items.length === 2 ? (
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
          {selection.items.length === 2 ? (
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
                      disabled={workspace.depositPaid}
                      icon={<Share2 size={18} />}
                      title="Shared"
                      detail="One input for both"
                      onClick={() => chooseSourcePlan("shared")}
                    />
                    <PlanButton
                      selected={workspace.sourcePlan === "separate"}
                      disabled={workspace.depositPaid}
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

          <section className="rounded-3xl border border-ring-primary/10 bg-ring-primary p-6 text-white shadow-[0_24px_70px_rgba(10,21,25,0.16)] sm:p-8">
            <p className={cn(tw.label, "text-ring-accent-soft")}>Deposit</p>
            <div className="mt-5 flex items-end justify-between gap-5">
              <div>
                <p className="text-sm text-white/55">Estimated Order Total</p>
                <p className="mt-1 font-serif text-3xl">
                  {formatVND(estimatedTotal)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm text-white/55">Deposit · 30%</p>
                <p className="mt-1 font-serif text-2xl text-ring-accent-soft">
                  {formatVND(deposit)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={confirmDeposit}
              disabled={workspace.depositPaid || !planReady}
              className={cn(
                "mt-7 inline-flex w-full items-center justify-center gap-2 rounded-full border px-6 py-3.5 font-sans text-[10px] font-semibold tracking-[0.3em] uppercase transition-all duration-300",
                workspace.depositPaid
                  ? "cursor-default border-emerald-300/35 bg-emerald-200/12 text-emerald-100"
                  : !planReady
                    ? "cursor-not-allowed border-white/12 bg-white/8 text-white/35"
                    : "cursor-pointer border-ring-accent-soft bg-ring-accent text-ring-secondary shadow-[0_12px_32px_rgba(201,173,122,0.28)] hover:-translate-y-0.5 hover:bg-[#dbc291]",
              )}
            >
              {workspace.depositPaid ? (
                <Check size={16} />
              ) : (
                <CreditCard size={16} />
              )}
              {workspace.depositPaid
                ? "Deposit confirmed"
                : planReady
                  ? "Simulate deposit"
                  : "Choose a plan first"}
            </button>
            <p className="mt-3 text-center text-xs leading-relaxed text-white/48">
              {planReady
                ? "Prototype only—no payment provider is contacted."
                : "Choose Shared or Separate before paying the deposit."}
            </p>
          </section>

          {workspace.depositPaid ? (
            <section className="rounded-3xl border border-emerald-700/15 bg-emerald-50/80 p-6 text-emerald-950 shadow-[0_20px_60px_rgba(10,21,25,0.06)] sm:p-8">
              <CheckCircle2 size={28} />
              <p className={cn(tw.label, "mt-5 text-emerald-800")}>
                Flow complete
              </p>
              <h2 className="mt-3 font-serif text-3xl">
                Your deposit is confirmed
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-emerald-900/70">
                Your Order is now visible in the account Orders page. You can
                safely start another design.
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
