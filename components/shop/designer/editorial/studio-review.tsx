import { StudioActionButton, StudioActionRow } from "./studio-action-row";
import { ChevronDown } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { StudioKeepsakeReviewState, type StudioKeepsakeContext } from "@/components/account/studio-keepsake";
import { PriceAmount } from "@/components/ui/price-amount";
import { FolioPaper } from "@/components/ui/folio";
import { StandardConfirmation } from "@/components/ui/folio-dialogs";
import { useContext, useId, useLayoutEffect, useRef, useState } from "react";
import { StudioTheme } from "@/lib/ui/studio-theme";
import type { PublicRingStudioStep, StudioRingProgress } from "@/components/collection/public-ring-estimate";
import { cn } from "@/lib/utils";
import type { PriceLine } from "@/lib/catalog/studio-pricing";
import { creativeTopics, type AtelierMessage } from "@/lib/catalog/atelier-creative-state";
import { customRequestInputSchema, customRequestReceiptSchema, customRequestSubmissionSchema, sameCustomHead, type CustomRequestInput, type CustomRequestReceipt } from "@/lib/catalog/custom-dossier";
import { StudioSummaryChoice } from "./studio-controls";
import { SpecLedger } from "../studio/studio-shell";

export type StudioReviewRing = {
  id: string;
  name: string;
  material?: string;
  gemstone?: string;
  size?: string;
  packageLabel?: string;
  engravingSetup?: string;
  memory?: string;
  memoryDraftStatus?: string;
  memoryScope?: Pick<StudioKeepsakeContext, "owner" | "design" | "source">;
  care?: string;
  estimate?: number;
  breakdown?: PriceLine[];
  estimating?: boolean;
  issue?: string;
  locked: boolean;
};

export function StudioCustomReview({ rings, onEdit, onRemove, onAdd, onRevert }: {
  rings: { id: string; name: string; applied: AtelierMessage[] }[];
  onEdit: (id: string, note: AtelierMessage) => void;
  onRemove: (id: string, note: AtelierMessage) => void;
  onAdd: (id: string) => void;
  onRevert: (id: string) => void;
}) {
  return <section aria-label="Custom quotation review" className="grid gap-3">
    <h3 className="font-serif text-xl text-ring-primary">Changes requested</h3>
    <p className="text-sm text-shop-muted">The preview and catalog selections are your reference. A jeweler must assess the requests below before a quotation can be issued.</p>
    {rings.map(({ id, name, applied }) => <article key={id} className="border-t border-current/15 pt-3">
      <h3 className="text-base font-semibold">{name}</h3>
      <ul className="mt-2 grid gap-2 text-sm">{applied.map((message) => <li key={message.id} className="wrap-anywhere whitespace-pre-wrap">
        <p className="font-semibold">{message.topic ? creativeTopics[message.topic] : "Custom request"}</p>
        <p>{message.text}</p>
        {message.size && message.text !== `Requested size: ${message.size}` && <span className="block text-xs">MEMORA size {message.size}</span>}
        {message.placement && <span className="block text-xs">Placement · {message.placement}</span>}
        <div className="flex flex-wrap gap-x-4">
          <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => onEdit(id, message)}>Edit request</button>
          <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => onRemove(id, message)}>Remove request</button>
        </div>
      </li>)}</ul>
      <div className="flex flex-wrap gap-x-4">
        <button type="button" className="min-h-11 text-sm font-semibold underline underline-offset-4" onClick={() => onAdd(id)}>Add a request</button>
        {applied.length > 0 && <button type="button" className="min-h-11 text-sm underline underline-offset-4" onClick={() => onRevert(id)}>Return to preset</button>}
      </div>
    </article>)}
  </section>;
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
          {additional && amount !== undefined && "+"}<PriceAmount amount={amount ?? null} fallback="Price unavailable" />
        </dd>
      </div>)}
      {included.length > 0 && <div className="flex items-baseline justify-between gap-3">
        <dt className="text-shop-muted">Included</dt>
        <dd className="min-w-0 text-right font-medium wrap-anywhere">{included.join(", ")}</dd>
      </div>}
    </dl>
  </details>;
}

export function StudioReview({ rings, busy, onEdit, onShape, changes }: {
  rings: StudioReviewRing[];
  busy: boolean;
  changes?: ReadonlyMap<string, readonly string[]>;
  onShape?: (id: string) => void;
  onEdit: (id: string, step: PublicRingStudioStep) => void;
}) {
  const paired = rings.length > 1;
  const studio = useContext(StudioTheme);
  return <div className="divide-y divide-ring-primary/15">
    {rings.map((ring, index) => {
      const rows: { label: string; value?: ReactNode; step: PublicRingStudioStep; optional?: boolean }[] = [
        { label: "Material", value: ring.material, step: "material" },
        { label: "Gemstone", value: ring.gemstone, step: "gemstone" },
        { label: "Ring size", value: ring.size, step: "size" },
        { label: "Engraving", value: ring.packageLabel && <>{ring.packageLabel}
          {ring.engravingSetup && <span className="mt-0.5 block text-xs text-shop-muted">{ring.engravingSetup}</span>}</>, step: "package" },
        { label: "Digital Memory & WebAR", value: ring.memory === "Included"
          ? ring.memoryDraftStatus ?? <StudioKeepsakeReviewState context={ring.memoryScope} />
          : ring.memory === "Declined" ? undefined : ring.memory,
          step: "package", optional: true },
        { label: "Saved care benefit", value: ring.care === "None" ? undefined : ring.care, step: "package", optional: true },
      ];
      const number = `Ring 0${index + 1}`;
      const summary = <>
        <span data-studio-bill-caption="" className="hidden">MEMORA · Configuration summary</span>
        {paired && <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="font-sans text-xs font-semibold tracking-wide text-shop-muted uppercase">{number}</p>
          {ring.estimate !== undefined && <p className="font-sans text-sm font-semibold tabular-nums text-ring-primary" aria-live="polite">
            <span className="sr-only">{ring.locked ? "Saved estimate" : "Ring subtotal"} </span>
            <PriceAmount amount={ring.estimate} />
          </p>}
        </div>}
        <h3 data-studio-bill-title="" className="wrap-anywhere font-serif text-xl leading-tight font-medium">{ring.name}</h3>
        {ring.locked && <p className="mt-1 text-sm text-shop-muted">Saved in cart</p>}
        <SpecLedger aria-label="Configuration summary" className="mt-2 mb-2">
          {onShape && <StudioSummaryChoice label="Shape" disabled={busy}
            onEdit={ring.locked ? undefined : () => onShape(ring.id)}>Original preset</StudioSummaryChoice>}
          {rows.filter(({ value, optional }) => value !== undefined || !optional)
            .map(({ label, value, step }) => <StudioSummaryChoice key={label} label={label} disabled={busy}
              editLabel={`Edit ${label.toLowerCase()} for ${number}`} onEdit={ring.locked ? undefined : () => onEdit(ring.id, step)}>
              {value || (ring.locked ? "Unavailable" : "Choose a selection")}
            </StudioSummaryChoice>)}
        </SpecLedger>
        {changes?.has(ring.id) && <p className="mb-3 text-sm text-shop-muted">{changes.get(ring.id)?.length
          ? <>Catalog options changed <span className="font-semibold text-ring-primary">{changes.get(ring.id)?.join(" · ")}</span></>
          : "Catalog options match the preset."}</p>}
        {ring.breakdown && <StudioPriceBreakdown lines={ring.breakdown} initiallyOpen={false} />}
        {ring.issue && <p data-studio-danger="" className="mt-2 text-sm text-customer-error">{ring.issue}</p>}
      </>;
      return <article key={ring.id} aria-label={`${number}, ${ring.name}`} className="py-4 first:pt-0 last:pb-0">
        {studio ? <FolioPaper compact studioReview>{summary}</FolioPaper> : summary}
      </article>;
    })}
  </div>;
}

export function StudioActions({ step, price, total, showTotal, updatingTotal, progress, busy, blocker, checkCart, actionLabel, edit, quietBlocker, customQuote,
  pendingNotes, incompleteQuote, quoteRequest, onContinue, onBack, continueLabel, navigationDisabled, onRepair, repairLabel, onPrimary, onAdd, onSaveBrief, saveBriefDisabled, addingToBag, showEstimate = true, secondaryReview = false }: {
  step: PublicRingStudioStep; price?: number; total?: number; showTotal: boolean; updatingTotal?: boolean;
  progress?: StudioRingProgress; busy: boolean; blocker?: string; checkCart: boolean; actionLabel: string;
  edit: boolean; quietBlocker?: boolean; customQuote?: string; incompleteQuote?: boolean; quoteRequest?: StudioQuoteRequest;
  pendingNotes?: boolean; onContinue: () => void; onBack?: () => void;
  continueLabel?: string; navigationDisabled?: boolean; onRepair?: () => void; onSaveBrief?: () => void;
  saveBriefDisabled?: boolean; repairLabel?: string; addingToBag?: boolean;
  onPrimary: () => void; onAdd?: (event: MouseEvent<HTMLButtonElement>) => void;
  showEstimate?: boolean;
  secondaryReview?: boolean;
}) {
  const review = step === "ready";
  const error = review ? blocker : progress?.estimateError;
  const canPurchase = !blocker && !checkCart && !navigationDisabled;
  return <section aria-label="Pricing and review" data-studio-review-actions="" className="bg-white/65 px-4 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:px-5">
    {showEstimate && !(review && customQuote) && <StudioEstimate price={price} total={total} showTotal={showTotal} updatingTotal={updatingTotal}
      progress={progress} customQuote={customQuote} />}
    {error && error !== customQuote && !checkCart && <p id="studio-action-reason" role="status" data-studio-feedback={quietBlocker ? undefined : "info"}
      className={cn("mt-1.5 text-sm leading-relaxed text-(--luminous-muted)", quietBlocker && "sr-only")}>{error}</p>}
    {progress?.estimateError && progress.retryEstimate && !review &&
      <button type="button" className="min-h-11 text-sm font-semibold underline underline-offset-4" onClick={progress.retryEstimate}>Retry estimate</button>}
    <StudioActionRow className="mt-2.5">
      {!review && onBack && <StudioActionButton intent="secondary" back disabled={busy || navigationDisabled} onClick={onBack}>Back</StudioActionButton>}
      {review && customQuote && !incompleteQuote ? <StudioQuoteActions disabled={busy || navigationDisabled} request={quoteRequest}
        onSave={saveBriefDisabled ? undefined : onSaveBrief} onEdit={onRepair} />
        : review && !canPurchase && !checkCart && !quietBlocker ? <>
          {onRepair && <StudioActionButton
            disabled={busy || navigationDisabled} onClick={onRepair}>{repairLabel ?? "Continue editing"}</StudioActionButton>}
          {onSaveBrief && <StudioActionButton intent={onRepair ? "secondary" : "primary"} disabled={busy || saveBriefDisabled || navigationDisabled} onClick={onSaveBrief}>Save draft</StudioActionButton>}
        </> : <>
          {review && onAdd ? <StudioActionButton intent="secondary" disabled={busy || saveBriefDisabled} onClick={onSaveBrief}>Save draft</StudioActionButton> :
          <StudioActionButton intent={secondaryReview && !review ? "secondary" : "primary"}
            disabled={busy || (review ? !canPurchase : navigationDisabled)} pending={busy && review && !addingToBag}
            pendingLabel={edit ? "Saving changes…" : "Checking availability…"}
            aria-describedby={error && error !== customQuote && !checkCart ? "studio-action-reason" : undefined}
            onClick={review ? onPrimary : onContinue}>
            {review ? actionLabel : continueLabel ?? (customQuote ? "Review custom brief" : pendingNotes ? "Review catalog configuration" : "Review design")}
          </StudioActionButton>}
          {review && onAdd && (canPurchase || addingToBag) && <StudioActionButton disabled={busy} pending={addingToBag} pendingLabel="Adding to bag…" onClick={onAdd}>Add to cart</StudioActionButton>}
        </>}
    </StudioActionRow>
  </section>;
}

type QuoteOutcome =
  | { status: "submitted"; receipt: CustomRequestReceipt; message: string; trackingOrderId?: string }
  | { status: "validation" | "recoverable" | "unknown"; message: string };
export type StudioQuoteRequest =
  | { available: false; reason: string }
  | { available: true; ready: false; reason: string }
  | { available: true; ready: true; head: CustomRequestInput["head"];
      resolveEdits: (continueRequest: () => void) => void; submit: () => Promise<QuoteOutcome>;
      onSubmitted: (receipt: CustomRequestReceipt, trackingOrderId?: string) => void };

export function prepareStudioQuote(input: CustomRequestInput, resolveEdits: (proceed: () => void) => void,
  onConfirmed: (href: string, receipt: CustomRequestReceipt) => void): StudioQuoteRequest {
  const command = customRequestInputSchema.safeParse(input).data;
  if (!command || command.configuration.unresolved.length) {
    return { available: true, ready: false, reason: "Review the design details before requesting a quote." };
  }
  return {
    available: true, ready: true, head: command.head, resolveEdits,
    async submit() {
      const response = await fetch("/api/account/custom-requests", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(command),
      });
      if (response.status === 503) return { status: "recoverable", message: "Online requests are temporarily unavailable. Your design is still here." };
      if (response.status === 401 || response.status === 403) return { status: "validation", message: "Confirm your account before requesting a quote." };
      if (response.status === 422) return { status: "validation", message: "Review this design version before trying again." };
      const result = response.ok ? customRequestSubmissionSchema.safeParse(await response.json()).data : undefined;
      if (!result || JSON.stringify(result.receipt.design) !== JSON.stringify(command)) {
        return { status: "unknown", message: "We couldn’t confirm your request. Check your orders before submitting again." };
      }
      return { status: "submitted", ...result, message: result.trackingOrderId
        ? "Request received. Opening order details…" : "Request received. Your order details are not available yet." };
    },
    onSubmitted(receipt, trackingOrderId) {
      if (trackingOrderId) onConfirmed(`/orders/${trackingOrderId}`, receipt);
    },
  };
}

const unavailableQuote = { available: false, reason: "Online quotations are temporarily unavailable. Save your design to continue later." } as const;

export function StudioQuoteActions({ onSave, onEdit, disabled, request = unavailableQuote }: {
  onSave?: () => void; onEdit?: () => void; disabled?: boolean; request?: StudioQuoteRequest;
}) {
  const reasonId = useId();
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState<QuoteOutcome>();
  const [confirmation, setConfirmation] = useState<CustomRequestInput["head"]>();
  const state = useRef({ request, disabled });
  const submitting = useRef(false);
  useLayoutEffect(() => { state.current = { request, disabled }; }, [request, disabled]);
  useLayoutEffect(() => () => { state.current = { request: unavailableQuote, disabled: true }; }, []);
  const locked = outcome?.status === "submitted" || outcome?.status === "unknown";
  async function submit() {
    const current = state.current;
    if (submitting.current || current.disabled || !current.request.available || !current.request.ready || locked) return;
    submitting.current = true;
    setPending(true);
    setOutcome(undefined);
    try {
      const result = await current.request.submit();
      const latest = state.current.request;
      if (!latest.available || !latest.ready || !sameCustomHead(latest.head, current.request.head)) return;
      if (result.status !== "submitted") { setOutcome(result); return; }
      const receipt = customRequestReceiptSchema.safeParse(result.receipt).data;
      if (!receipt || !sameCustomHead(receipt.binding, current.request.head)) {
        setOutcome({ status: "unknown", message: "We couldn’t verify the submitted revision. Check the request before trying again." });
        return;
      }
      setOutcome({ ...result, receipt });
      latest.onSubmitted(receipt, result.trackingOrderId);
    } catch {
      setOutcome({ status: "unknown", message: "We couldn’t confirm whether your request was received. Check its status before submitting again." });
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }
  if (!request.available) return <>
    <p id={reasonId} data-studio-feedback="info" className="basis-full text-sm text-customer-muted">{request.reason}</p>
    {onEdit && <StudioActionButton intent="secondary" disabled={disabled} onClick={onEdit}>Edit design</StudioActionButton>}
    <StudioActionButton intent="secondary" disabled={disabled || !onSave} onClick={onSave}>Save draft</StudioActionButton>
    <StudioActionButton disabled aria-describedby={reasonId} title={request.reason}>Request a quote</StudioActionButton>
  </>;
  return <>
    {!request.ready && <p id={reasonId} data-studio-feedback="info" className="basis-full text-sm text-customer-muted">{request.reason}</p>}
    {outcome && <p className="basis-full text-sm" data-studio-feedback={outcome.status === "submitted" ? "success" : "error"}
      role={outcome.status === "submitted" ? "status" : "alert"}>{outcome.message}</p>}
    {onSave && <StudioActionButton intent="secondary" disabled={disabled || pending} onClick={onSave}>Save draft</StudioActionButton>}
    <StudioActionButton disabled={disabled || pending || locked || !request.available || !request.ready}
      aria-describedby={!request.available || !request.ready ? reasonId : undefined}
      pending={pending} pendingLabel="Sending request…" onClick={() => {
        if (request.available && request.ready) request.resolveEdits(() => {
          const latest = state.current.request;
          if (latest.available && latest.ready) setConfirmation(latest.head);
        });
      }}>Request a quote</StudioActionButton>
    <StandardConfirmation atelierMotion open={Boolean(confirmation && request.ready && sameCustomHead(request.head, confirmation))}
      onOpenChange={open => { if (!open) setConfirmation(undefined); }}
      title="Send this design for a quote?" description="Your jeweler will review this version. Later changes require a new request."
      cancelLabel="Keep reviewing" confirmLabel="Request a quote" onConfirm={() => {
        const latest = state.current.request;
        setConfirmation(undefined);
        if (confirmation && latest.available && latest.ready && sameCustomHead(latest.head, confirmation)) void submit();
      }} />
  </>;
}

export function StudioEstimate({ price, total, showTotal, updatingTotal, progress, customQuote, exhibition }: {
  price?: number; total?: number; showTotal?: boolean; updatingTotal?: boolean; progress?: StudioRingProgress;
  customQuote?: string; exhibition?: boolean;
}) {
  if (customQuote) return <div className="grid gap-1" role="status">
    <strong className="font-serif text-xl font-medium text-ring-primary">Quotation required</strong>
  </div>;
  const estimating = showTotal ? updatingTotal : progress?.estimating;
  const previous = !showTotal && price === undefined ? progress?.previousEstimate : undefined;
  const value = showTotal ? total : price ?? previous?.amount;
  const status = estimating ? "Updating estimate…"
    : progress?.estimateError ? "Price unavailable" : progress?.configurationIssue?.priceLabel ?? "Estimate pending";
  const label = previous ? previous.sameSelection ? "Previous estimate" : "Previous selection estimate"
    : showTotal ? "Estimated total · all rings" : exhibition ? "Catalog estimated price"
      : progress || value === undefined ? "Estimated price" : "Saved ring estimate";
  return <div className={exhibition ? "rounded-xl border border-ring-primary/12 bg-[var(--studio-field,#fffa)] px-4 py-2.5" : undefined}>
    <div className="flex min-h-8 flex-wrap items-baseline justify-between gap-2">
      <span className="text-xs font-semibold text-(--luminous-muted)">{label}</span>
      <strong aria-live="polite" className={cn("text-right tabular-nums", value === undefined ? "text-sm font-semibold"
        : "font-serif text-[1.75rem] leading-tight font-medium lining-nums")}>
        {value === undefined ? status : <PriceAmount amount={value} variant="display" className="text-[inherit]" />}
      </strong>
    </div>
  </div>;
}
