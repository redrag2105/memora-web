import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { guestOrderSyncPath } from "@/lib/guest-order-sync";
import { ChevronDown } from "lucide-react";
import type { MouseEvent } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import type { PublicRingStudioStep, StudioRingProgress } from "@/components/collection/public-ring-estimate";
import { formatVND } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { PriceLine } from "@/lib/catalog/studio-pricing";

export type StudioReviewRing = {
  id: string;
  name: string;
  material?: string;
  gemstone?: string;
  size?: string;
  packageLabel?: string;
  memory?: string;
  care?: string;
  estimate?: number;
  breakdown?: PriceLine[];
  estimating?: boolean;
  issue?: string;
  locked: boolean;
};

function estimateLabel(amount?: number, updating?: boolean) {
  return amount === undefined ? (updating ? "Updating estimate…" : "Price unavailable") : formatVND(amount);
}

function StudioPriceBreakdown({ lines, initiallyOpen }: { lines: PriceLine[]; initiallyOpen: boolean }) {
  const [base, ...addOns] = lines;
  if (!base) return null;
  const charges = [base, ...addOns.filter(({ amount }) => amount !== undefined && amount > 0)];
  const included = addOns.filter(({ amount, detail }) => amount === undefined && detail === "Included").map(({ label }) => label);
  return <details open={initiallyOpen} className="group border-t border-ring-primary/15">
    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-(--radius-action) font-sans text-sm font-semibold text-ring-primary marker:hidden hover:text-ring-secondary focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
      Price breakdown
      <ChevronDown size={16} aria-hidden className="shrink-0 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" />
    </summary>
    <dl aria-label="Price breakdown" className="space-y-1.5 pb-2 text-sm">
      {charges.map(({ label, amount, additional }) => <div key={label} className="flex items-baseline justify-between gap-3">
        <dt className="min-w-0 wrap-anywhere">{label}</dt>
        <dd className="shrink-0 max-w-[52%] text-right font-medium text-ring-primary tabular-nums wrap-anywhere">
          {additional && amount !== undefined && "+"}{estimateLabel(amount)}
        </dd>
      </div>)}
      {included.length > 0 && <div className="flex items-baseline justify-between gap-3">
        <dt className="text-shop-muted">Included</dt>
        <dd className="min-w-0 text-right font-medium wrap-anywhere">{included.join(", ")}</dd>
      </div>}
    </dl>
  </details>;
}

export function StudioReview({ rings, busy, onEdit }: {
  rings: StudioReviewRing[];
  busy: boolean;
  onEdit: (id: string, step: PublicRingStudioStep) => void;
}) {
  const paired = rings.length > 1;
  return <div className="divide-y divide-ring-primary/15">
    {rings.map((ring, index) => {
      const rows: { label: string; value?: string; step: PublicRingStudioStep }[] = [
        { label: "Material", value: ring.material, step: "material" },
        { label: "Gemstone", value: ring.gemstone, step: "gemstone" },
        { label: "Ring size", value: ring.size, step: "size" },
        { label: "Personalization", value: ring.packageLabel, step: "package" },
        { label: "Digital Memory", value: ring.breakdown && ring.memory === "Included" ? undefined : ring.memory, step: "package" },
        { label: "Optional care", value: ring.care === "None" ? undefined : ring.care, step: "package" },
      ];
      const number = `Ring 0${index + 1}`;
      return <article key={ring.id} aria-label={`${number}, ${ring.name}`} className="py-4 first:pt-0 last:pb-0">
        {paired && <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="font-sans text-xs font-semibold tracking-wide text-shop-muted uppercase">{number}</p>
          <p className="font-sans text-sm font-semibold tabular-nums text-ring-primary" aria-live="polite">
            <span className="sr-only">{ring.locked ? "Saved estimate" : "Ring subtotal"} </span>
            {estimateLabel(ring.estimate, ring.estimating)}
          </p>
        </div>}
        <h3 className="wrap-anywhere font-serif text-2xl leading-tight">{ring.name}</h3>
        {ring.locked && <p className="mt-1 text-sm text-shop-muted">Saved in cart</p>}
        <dl aria-label="Configuration summary" className="mt-2 mb-2">
          {rows.filter(({ label, value }) => value !== undefined || ["Material", "Gemstone", "Ring size", "Personalization"].includes(label))
            .map(({ label, value, step }) => <div key={label} className="grid min-h-9 grid-cols-[minmax(0,.86fr)_minmax(0,1.14fr)_auto] items-center gap-x-2 text-sm">
              <dt className="text-shop-muted">{label}</dt>
              <dd className="wrap-anywhere py-1 font-medium text-ring-primary">{value || "—"}</dd>
              {!ring.locked && <dd>
                <button type="button" disabled={busy} onClick={() => onEdit(ring.id, step)}
                  aria-label={`Edit ${label.toLowerCase()} for ${number}`}
                  className={buttonVariants({ variant: "customer-tertiary", size: "customer-sm", className: "px-2 text-shop-muted no-underline max-[767px]:min-h-11" })}>Edit</button>
              </dd>}
            </div>)}
        </dl>
        {ring.breakdown && <StudioPriceBreakdown lines={ring.breakdown} initiallyOpen={!paired} />}
        {paired && ring.issue && <p className="mt-2 text-sm text-red-800">{ring.issue}</p>}
      </article>;
    })}
  </div>;
}

export function StudioActions({ step, price, total, showTotal, updatingTotal, progress, busy, blocker, cartStatus, checkCart, actionLabel, savingEdit,
  previous, onNext, onBack, onPrimary, onAdd }: {
  step: PublicRingStudioStep;
  price?: number;
  total?: number;
  showTotal: boolean;
  updatingTotal?: boolean;
  progress?: StudioRingProgress;
  busy: boolean;
  blocker?: string;
  cartStatus?: { text: string; error?: boolean; needsGuestSync?: boolean };
  checkCart: boolean;
  actionLabel: string;
  savingEdit?: boolean;
  previous: boolean;
  onNext: () => void;
  onBack: () => void;
  onPrimary: () => void;
  onAdd?: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const review = step === "ready";
  const estimating = showTotal ? updatingTotal : progress?.estimating;
  const value = showTotal ? total : price;
  const status = value !== undefined ? formatVND(value) : estimating ? "Updating estimate…" : progress?.estimateError ? "Price unavailable"
    : progress?.configurationIssue?.priceLabel ?? "Complete configuration to see price";
  return <div className="sticky bottom-0 z-10 shrink-0 border-t border-ring-primary/15 bg-ring-background px-5 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:px-7 min-[768px]:[@media(min-height:560px)]:static min-[768px]:[@media(min-height:560px)]:bg-transparent xl:px-9">
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <span className="text-sm text-shop-muted">{showTotal ? "Estimated total · both rings" : "Estimated price"}</span>
      <strong aria-live="polite" className={cn("text-right tabular-nums",
        value === undefined ? "font-sans text-sm xl:text-base" : review ? "font-serif text-2xl xl:text-[1.75rem]" : "font-serif text-xl xl:text-2xl")}>
        {status}
      </strong>
    </div>
    {progress?.estimateError && !(review && blocker === progress.estimateError) && <p className="mt-1 text-xs text-red-800">{progress.estimateError}</p>}
    {progress?.estimateError && progress.retryEstimate && <button type="button" disabled={busy || checkCart}
      onClick={progress.retryEstimate} className={buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2" })}>Retry estimate</button>}
    {review && blocker && !checkCart && <p id="studio-action-reason" role="status" className="mt-1 text-xs leading-snug text-shop-muted">{blocker}</p>}
    {cartStatus && <p role={cartStatus.error ? "alert" : "status"} className={cn("mt-1 text-xs leading-snug", cartStatus.error && "text-red-800")}>{cartStatus.text}
      {cartStatus.needsGuestSync && <> <Link href={guestOrderSyncPath} target="_blank" rel="noopener"
        className="font-semibold underline underline-offset-2">Sync guest orders in a new tab</Link></>}
    </p>}
    {checkCart && <p id="studio-action-reason" className="mt-1 text-xs">Check your <Link href="/cart" className="font-semibold underline">cart</Link> before trying again.</p>}
    <div className="mt-2.5 flex gap-2">
      {!review && previous && <Button type="button" variant="customer-tertiary" size="customer" disabled={busy} onClick={onBack}>Back</Button>}
      {review && onAdd && <Button type="button" variant="customer-secondary" size="customer" className="px-3" disabled={busy || Boolean(blocker) || checkCart}
        aria-describedby={blocker || checkCart ? "studio-action-reason" : undefined} onClick={onAdd}>Add to cart</Button>}
      <Button type="button" variant="customer-primary" size={review ? "customer-lg" : "customer"} className="min-w-0 flex-1 px-3"
        disabled={busy || (review && (Boolean(blocker) || checkCart))} pending={review ? savingEdit : undefined} pendingLabel="Saving changes…"
        aria-describedby={review && (blocker || checkCart) ? "studio-action-reason" : undefined}
        onClick={review ? onPrimary : onNext}>{review ? actionLabel : "Continue"}</Button>
    </div>
  </div>;
}
