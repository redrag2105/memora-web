import { ChevronDown } from "lucide-react";
import type { MouseEvent } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { LunarOfferNote } from "@/components/ui/lunar-campaign";
import type { PublicRingStudioStep, StudioRingProgress } from "@/components/collection/public-ring-estimate";
import { formatVND } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { PriceLine } from "@/lib/catalog/studio-pricing";
import type { AtelierMessage } from "@/lib/catalog/atelier-creative-state";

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

export function StudioCustomReview({ rings, onEdit }: {
  rings: { id: string; name: string; applied: AtelierMessage[] }[]; onEdit: (id: string) => void;
}) {
  return <section aria-label="Custom quotation review" className="grid gap-3">
    <p className="text-sm text-(--luminous-muted)">Your requests are saved in this device brief. A separate atelier review and quotation are needed. The preview shows the configured catalog ring.</p>
    {rings.filter(({ applied }) => applied.length).map(({ id, name, applied }) => <article key={id} className="border-t border-ring-primary/12 pt-3">
      <h3 className="text-base font-semibold">{name}</h3>
      <ul className="mt-2 grid list-disc gap-1 pl-5 text-sm">{applied.map((message) => <li key={message.id} className="wrap-anywhere whitespace-pre-wrap">
        {message.text}{message.size && message.text !== `Requested size: ${message.size}` && <span className="block text-xs">MEMORA size {message.size}</span>}
        {message.placement && <span className="block text-xs">Placement · {message.placement}</span>}
      </li>)}</ul>
      <button type="button" className="min-h-11 text-sm font-semibold underline underline-offset-4" onClick={() => onEdit(id)}>Edit this brief</button>
    </article>)}
  </section>;
}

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
        { label: "Saved care benefit", value: ring.care === "None" ? undefined : ring.care, step: "package" },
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
        <h3 className="wrap-anywhere text-lg leading-tight font-bold tracking-tight">{ring.name}</h3>
        {ring.locked && <p className="mt-1 text-sm text-shop-muted">Saved in cart</p>}
        <dl aria-label="Configuration summary" className="mt-2 mb-2">
          {rows.filter(({ label, value }) => value !== undefined || ["Material", "Gemstone", "Ring size", "Personalization"].includes(label))
            .map(({ label, value, step }) => <div key={label} className="grid min-h-11 grid-cols-[minmax(0,.86fr)_minmax(0,1.14fr)_auto] items-center gap-x-2 border-b border-ring-primary/8 text-sm">
              <dt className="text-shop-muted">{label}</dt>
              <dd className="wrap-anywhere py-1 font-medium text-ring-primary">{value || "—"}</dd>
              {!ring.locked && <dd>
                <button type="button" disabled={busy} onClick={() => onEdit(ring.id, step)}
                  aria-label={`Edit ${label.toLowerCase()} for ${number}`}
                  className={buttonVariants({ variant: "customer-tertiary", size: "customer-sm", className: "px-2 text-shop-muted no-underline max-[767px]:min-h-11" })}>Edit</button>
              </dd>}
            </div>)}
        </dl>
        {ring.breakdown && <StudioPriceBreakdown lines={ring.breakdown} initiallyOpen={false} />}
        {ring.issue && <p className="mt-2 text-sm text-red-800">{ring.issue}</p>}
      </article>;
    })}
  </div>;
}

export function StudioActions({ step, price, total, showTotal, updatingTotal, progress, busy, blocker, checkCart, actionLabel, edit, quietBlocker, customQuote,
  pendingNotes, onReview, onRepair, onPrimary, onAdd, onRefine, showEstimate = true }: {
  step: PublicRingStudioStep; price?: number; total?: number; showTotal: boolean; updatingTotal?: boolean;
  progress?: StudioRingProgress; busy: boolean; blocker?: string; checkCart: boolean; actionLabel: string;
  edit: boolean; quietBlocker?: boolean; customQuote?: string; pendingNotes?: boolean; onReview: () => void; onRepair?: () => void; onRefine?: () => void;
  onPrimary: () => void; onAdd?: (event: MouseEvent<HTMLButtonElement>) => void;
  showEstimate?: boolean;
}) {
  const review = step === "ready";
  const error = review ? blocker : progress?.estimateError;
  const canPurchase = !blocker && !checkCart;
  return <section aria-label="Pricing and review" className="bg-white/65 px-4 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:px-5">
    {review && !edit && !customQuote && <LunarOfferNote placement="studio" />}
    {showEstimate && <StudioEstimate price={price} total={total} showTotal={showTotal} updatingTotal={updatingTotal}
      progress={progress} customQuote={customQuote === error ? undefined : customQuote} />}
    {error && !checkCart && <p id="studio-action-reason" role="status" className={cn("mt-1.5 text-xs leading-relaxed text-(--luminous-muted)", quietBlocker && "sr-only")}>{error}</p>}
    {progress?.estimateError && progress.retryEstimate && !review &&
      <button type="button" className="min-h-11 text-sm font-semibold underline underline-offset-4" onClick={progress.retryEstimate}>Retry estimate</button>}
    <div className="mt-2.5 flex flex-wrap gap-2">
      {review && onAdd && canPurchase && <Button type="button" variant="customer-secondary" size="customer" disabled={busy} onClick={onAdd}>Add to bag</Button>}
      {review && customQuote && onRefine ? <Button type="button" variant="sculptural-studio" size="customer" className="min-w-0 flex-1"
        onClick={onRefine}>Return to design notes</Button>
        : review && !canPurchase && onRepair && !checkCart && !quietBlocker
        ? <Button type="button" variant="sculptural-studio" size="customer" className="min-w-0 flex-1" disabled={busy} onClick={onRepair}>Review selection</Button>
        : <Button type="button" variant={review && !edit ? "customer-purchase" : "sculptural-studio"} size="customer" className="min-w-0 flex-1"
          disabled={busy || (review && !canPurchase)} pending={busy && review} pendingLabel={edit ? "Saving changes…" : "Updating bag…"}
          aria-describedby={error && !checkCart ? "studio-action-reason" : undefined}
          onClick={review ? onPrimary : onReview}>{review ? actionLabel : customQuote ? "Review custom brief" : pendingNotes ? "Review catalog configuration" : "Review design"}</Button>}
    </div>
  </section>;
}

export function StudioEstimate({ price, total, showTotal, updatingTotal, progress, customQuote, exhibition }: {
  price?: number; total?: number; showTotal?: boolean; updatingTotal?: boolean; progress?: StudioRingProgress;
  customQuote?: string; exhibition?: boolean;
}) {
  const estimating = showTotal ? updatingTotal : progress?.estimating;
  const previous = !showTotal && price === undefined ? progress?.previousEstimate : undefined;
  const value = showTotal ? total : price ?? previous?.amount;
  const status = value !== undefined ? formatVND(value) : estimating ? "Updating estimate…"
    : progress?.estimateError ? "Price unavailable" : progress?.configurationIssue?.priceLabel ?? "Estimate pending";
  const label = previous ? previous.sameSelection ? "Previous estimate" : "Previous selection estimate"
    : showTotal ? "Estimated total · both rings" : exhibition || customQuote ? "Catalog estimated price"
      : progress || value === undefined ? "Estimated price" : "Saved ring estimate";
  return <div className={exhibition ? "rounded-xl border border-ring-primary/12 bg-white/64 px-4 py-2.5" : undefined}>
    <div className="flex min-h-8 flex-wrap items-baseline justify-between gap-2">
      <span className="text-xs font-semibold text-(--luminous-muted)">{label}</span>
      <strong aria-live="polite" className={cn("text-right tabular-nums", value === undefined ? "text-sm font-semibold"
        : "font-serif text-[1.75rem] leading-tight font-medium lining-nums")}>{status}</strong>
    </div>
    {customQuote && <p className="mt-2 text-xs leading-relaxed text-(--luminous-muted)">{customQuote}</p>}
  </div>;
}
