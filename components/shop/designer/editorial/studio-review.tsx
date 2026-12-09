import Link from "next/link";
import type { MouseEvent } from "react";
import type { PublicRingStudioStep, StudioRingProgress } from "@/components/collection/public-ring-estimate";
import { formatVND } from "@/lib/formatters";
import { cn } from "@/lib/utils";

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
  estimating?: boolean;
  issue?: string;
  locked: boolean;
};

export function StudioReview({ rings, busy, onEdit }: {
  rings: StudioReviewRing[];
  busy: boolean;
  onEdit: (id: string, step: PublicRingStudioStep) => void;
}) {
  return <div className="space-y-6">
    {rings.map((ring, index) => {
      const rows: { label: string; value?: string; step: PublicRingStudioStep }[] = [
        { label: "Material", value: ring.material, step: "material" },
        { label: "Gemstone", value: ring.gemstone, step: "gemstone" },
        { label: "Ring size", value: ring.size, step: "size" },
        { label: "Personalization", value: ring.packageLabel, step: "package" },
        { label: "Digital Memory", value: ring.memory, step: "package" },
        { label: "Optional care", value: ring.care, step: "package" },
      ];
      return <article key={ring.id} aria-label={`Ring 0${index + 1}, ${ring.name}`}>
        {rings.length > 1 && <p className="mb-1 text-xs font-medium tracking-wide text-shop-muted">RING 0{index + 1}</p>}
        <h3 className="wrap-anywhere font-serif text-2xl leading-tight">{ring.name}</h3>
        {ring.locked && <p className="mt-1 text-sm text-shop-muted">Saved in cart</p>}
        <dl className="mt-3 divide-y divide-ring-primary/12 border-y border-ring-primary/12">
          {rows.filter(({ label, value }) => value !== undefined || ["Material", "Gemstone", "Ring size", "Personalization"].includes(label))
            .map(({ label, value, step }) => <div key={label} className="grid min-h-10 grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_auto] items-center gap-x-2 py-1 text-sm">
              <dt className="text-shop-muted">{label}</dt>
              <dd className="wrap-anywhere font-medium">{value || "—"}</dd>
              {!ring.locked && <dd>
                <button type="button" disabled={busy} onClick={() => onEdit(ring.id, step)}
                  aria-label={`Edit ${label.toLowerCase()} for Ring 0${index + 1}`}
                  className="min-h-10 rounded-full px-2.5 text-xs font-semibold underline decoration-ring-primary/30 underline-offset-4 hover:bg-ring-primary/5 hover:decoration-ring-primary focus-visible:outline-2 disabled:opacity-55">Edit</button>
              </dd>}
            </div>)}
        </dl>
        <p className="mt-3 flex flex-wrap justify-between gap-2 text-sm">
          <span>{ring.locked ? "Saved estimate" : "Estimated price"}</span>
          <strong>{ring.estimate === undefined ? (ring.estimating ? "Updating…" : "Unavailable") : formatVND(ring.estimate)}</strong>
        </p>
        {ring.issue && <p className="mt-2 text-sm text-red-800">{ring.issue}</p>}
      </article>;
    })}
  </div>;
}

export function StudioActions({ step, price, total, showTotal, progress, busy, blocker, cartStatus, checkCart, actionLabel,
  previous, onNext, onBack, onPrimary, onAdd }: {
  step: PublicRingStudioStep;
  price?: number;
  total?: number;
  showTotal: boolean;
  progress?: StudioRingProgress;
  busy: boolean;
  blocker?: string;
  cartStatus?: { text: string; error?: boolean };
  checkCart: boolean;
  actionLabel: string;
  previous: boolean;
  onNext: () => void;
  onBack: () => void;
  onPrimary: () => void;
  onAdd?: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const review = step === "ready";
  const primary = "min-h-11 w-full bg-ring-primary px-3 py-2 text-sm font-semibold text-ring-background enabled:hover:bg-ring-secondary disabled:opacity-50";
  const secondary = "min-h-11 border border-ring-primary/25 px-3 py-2 text-sm font-semibold enabled:hover:bg-ring-primary/5 disabled:opacity-50";
  return <div className="sticky bottom-0 z-10 shrink-0 border-t border-ring-primary/15 bg-ring-background px-5 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:px-7 min-[768px]:[@media(min-height:560px)]:static min-[768px]:[@media(min-height:560px)]:bg-transparent xl:px-9">
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <span className="text-sm text-shop-muted">{showTotal ? "Estimated total · both rings" : "Estimated price"}</span>
      <strong className="font-serif text-xl tabular-nums xl:text-2xl">
        {showTotal ? (total === undefined ? "—" : formatVND(total)) : price === undefined ? "—" : formatVND(price)}
      </strong>
    </div>
    {progress?.estimating && !showTotal && price !== undefined && <p role="status" className="text-xs text-shop-muted">Updating estimate…</p>}
    {progress?.estimateError && !(review && blocker === progress.estimateError) && <p className="mt-1 text-xs text-red-800">{progress.estimateError}</p>}
    {progress?.estimateError && progress.retryEstimate && <button type="button" disabled={busy || checkCart}
      onClick={progress.retryEstimate} className="min-h-8 text-xs font-semibold underline underline-offset-4">Retry estimate</button>}
    {review && blocker && !checkCart && <p id="studio-action-reason" role="status" className="mt-1 text-xs leading-snug text-shop-muted">{blocker}</p>}
    {cartStatus && <p role={cartStatus.error ? "alert" : "status"} className={cn("mt-1 text-xs leading-snug", cartStatus.error && "text-red-800")}>{cartStatus.text}</p>}
    {checkCart && <p id="studio-action-reason" className="mt-1 text-xs">Check your <Link href="/cart" className="font-semibold underline">cart</Link> before trying again.</p>}
    <div className="mt-2.5 flex gap-2">
      {!review && previous && <button type="button" className={secondary} disabled={busy} onClick={onBack}>Back</button>}
      {review && onAdd && <button type="button" className={cn(secondary, "shrink-0")} disabled={busy || Boolean(blocker) || checkCart}
        aria-describedby={blocker || checkCart ? "studio-action-reason" : undefined} onClick={onAdd}>Add to cart</button>}
      <button type="button" className={primary} disabled={busy || (review && (Boolean(blocker) || checkCart))}
        aria-describedby={review && (blocker || checkCart) ? "studio-action-reason" : undefined}
        onClick={review ? onPrimary : onNext}>{review ? actionLabel : "Continue"}</button>
    </div>
  </div>;
}
