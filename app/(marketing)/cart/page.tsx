"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ShoppingBag,
} from "lucide-react";
import { AccountFooter } from "@/components/account/account-footer";
import { retailCarePlanLabel } from "@/lib/catalog/retail-care-plan";
import { canEditPlainGuestDraft } from "@/lib/catalog/guest-cart";
import { DesignCodeActions } from "@/components/cart/design-code-actions";
import { DesignCodePreview } from "@/components/cart/design-code-preview";
import { useAccountCart } from "@/components/cart/use-account-cart";
import { useCartPrices } from "@/components/cart/use-cart-prices";
import { cartCheckoutHref, studioCartHref } from "@/lib/catalog/studio-retail";
import { accountSignInHref } from "@/lib/account-destination";
import { guestCartPendingLabels, useGuestCart } from "@/components/cart/use-guest-cart";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { formatDateTime, formatVND } from "@/lib/formatters";
import { customerUi, tw } from "@/lib/ui/memora-tw";
import { buttonVariants } from "@/components/ui/button";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { cn } from "@/lib/utils";
import { studioCartError } from "@/components/shop/designer/studio-cart-add";

const cartButton = buttonVariants({ variant: "customer-secondary", size: "customer", className: "rounded-full" });
const editButton = buttonVariants({ variant: "customer-primary", size: "customer", className: "rounded-full" });
const removeButton = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2 hover:text-customer-error" });
const summaryButton = cn(
  tw.btnPrimary,
  "inline-flex w-full items-center justify-center gap-2 bg-ring-accent px-6 py-3.5 text-ring-secondary hover:bg-ring-accent-soft disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:translate-y-0",
);

const accountPackageName = { NONE: "No personalization", FINGERPRINT: "Fingerprint", SOUNDWAVE: "SoundWave" };
export default function CartPage() {
  const { state, refresh, claim, claiming, changeRing, changing, feedback, selected, toggleSelection, previewPrice } = useAccountCart();
  const items = state.phase === "ready" ? state.account.cart.items : [];
  const prices = useCartPrices(items.filter(({ reviewKey }) => reviewKey).map(({ draftId }) => draftId), previewPrice);
  const feedbackRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (feedback?.focus && document.activeElement === document.body) feedbackRef.current?.focus({ preventScroll: true });
  }, [feedback]);
  if (state.phase === "signed-out") return <LiveCart canSignIn />;
  const guest = state.phase === "ready" ? state.guest : null;
  const cartLocked = claiming || changing !== null;
  const estimateBlocked = cartLocked || feedback?.error;
  const selectedTotal = items.filter(({ draftId }) => selected.includes(draftId))
    .reduce((sum, item) => sum + (prices[item.draftId]?.totalEstimatedPrice ?? item.estimatedPrice), 0);
  return (
    <CartLayout
      label="Account cart"
      description="Rings saved to your Memora account."
      busy={state.phase === "loading" || cartLocked}
      items={<>
        {state.phase === "loading" && <p role="status" className="text-sm">Loading account cart…</p>}
        {state.phase === "error" && <div className="rounded-[1.75rem] border border-ring-primary/15 bg-white/60 p-5">
          <p role="alert" className="text-sm text-red-800">{state.message}</p>
          <button type="button" className={cn("mt-4", cartButton)} onClick={() => void refresh()}>Refresh cart</button>
        </div>}
        {state.phase === "ready" && <>
          <StudioCartFeedback />
          <DesignCodePreview scope="account" disabled={cartLocked} onSaved={(id) => void refresh(id)} />
          {feedback && <p ref={feedbackRef} tabIndex={feedback.focus ? -1 : undefined}
            role={feedback.error ? "alert" : "status"} className={cn("text-sm", feedback.error && "text-red-800")}>{feedback.message}</p>}
          {claiming && <p role="status" className="text-sm">Moving guest rings and checking your carts…</p>}
          {state.guestError && <p role="status" className="text-sm text-ring-primary/75">{state.guestError}</p>}
          {guest?.revision && <section aria-labelledby="guest-rings-title" className="rounded-[1.75rem] border border-ring-primary/15 bg-white/60 p-5 sm:p-6">
            <h2 id="guest-rings-title" className="font-serif text-2xl">Rings saved as a guest</h2>
            <p className="mt-2 text-sm text-shop-muted">Move all eligible rings from this guest cart to your account. Estimates may update.</p>
            <ul className="mt-4 divide-y divide-ring-primary/10">
              {guest.items.map((item, index) => <li key={index} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 text-sm">
                <span className="min-w-0 wrap-anywhere">{item.templateName} · {item.materialName} · Size {item.targetSize}</span>
                <span className="font-semibold">{item.estimatedPrice ? formatVND(item.estimatedPrice) : "Estimate unavailable"}</span>
              </li>)}
            </ul>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button type="button" className={cn("mt-3", cartButton)} disabled={cartLocked || feedback?.error}>Move guest rings</button>
              </AlertDialogTrigger>
              <AlertDialogContent className="max-w-[calc(100%-2rem)] sm:max-w-sm">
                <AlertDialogHeader>
                  <AlertDialogTitle>Move guest rings to your account?</AlertDialogTitle>
                  <AlertDialogDescription>All eligible rings in this guest cart will move to your signed-in account. Rings that cannot be moved will stay in the guest cart.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction disabled={claiming} onClick={() => void claim()}>Move rings</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </section>}
          {items.length ? items.map((item, index) => {
            const selectedItem = selected.includes(item.draftId);
            const price = prices[item.draftId];
            return <CartItemCard key={item.draftId} index={index} name={item.templateName}
              price={(price?.totalEstimatedPrice ?? item.estimatedPrice) || null} packageName={accountPackageName[item.personalizationPackage]}
              selected={selectedItem} onToggle={item.reviewKey ? () => toggleSelection(item.draftId) : undefined}
              disableToggle={estimateBlocked || (!selectedItem && selected.length >= 2)}
              details={<>
                <Detail label="Material" value={item.materialName} />
                <Detail label="Gemstones" value={item.gemstoneCount ? String(item.gemstoneCount) : "None"} />
                <Detail label="Ring size" value={`Size ${item.targetSize}`} />
                <Detail label="Memory" value={item.memoryEnabled ? "Included" : "Off"} />
                {item.hasMaintenance && <Detail label="Care plan" value={item.maintenancePlan ? retailCarePlanLabel : "Included"} />}
              </>}
            >
              <CartPriceNote price={price} />
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Link href={`/design/edit/${item.draftId}?scope=account`} aria-disabled={cartLocked} className={cn(editButton, cartLocked && "pointer-events-none opacity-60")} tabIndex={cartLocked ? -1 : undefined}>Edit design</Link>
                {item.duplicateKey && <button type="button" className={cartButton}
                  disabled={cartLocked || feedback?.error} onClick={() => void changeRing("copy", item.draftId)}>
                  {changing?.action === "copy" && changing.draftId === item.draftId ? "Duplicating ring…" : "Duplicate"}
                </button>}
                {item.removeKey && <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <button type="button" className={removeButton} disabled={cartLocked || feedback?.error}>
                      {changing?.action === "remove" && changing.draftId === item.draftId ? "Removing ring…" : "Remove"}
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="max-w-[calc(100%-2rem)] wrap-anywhere sm:max-w-sm">
                    <AlertDialogHeader>
                      <AlertDialogTitle>Remove this ring from your cart?</AlertDialogTitle>
                      <AlertDialogDescription>{item.templateName} · {item.materialName} · Size {item.targetSize}. Any unused Design Code for this ring will be revoked.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep ring</AlertDialogCancel>
                      <AlertDialogAction variant="destructive" disabled={cartLocked} onClick={() => void changeRing("remove", item.draftId)}>
                        Remove ring
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>}
              </div>
              <CartSharing scope="account" draftId={item.draftId} disabled={cartLocked} />
            </CartItemCard>;
          }) : <EmptyCart catalogHref="/collection" />}
        </>}
      </>}
      summary={state.phase === "ready" && <CartSummary ringCount={selected.length} total={selected.length ? selectedTotal : null}>
        <CheckoutLink selected={selected} disabled={Boolean(estimateBlocked)} />
        <p className="mt-3 text-center text-sm text-white/80">Select one or two rings to order.</p>
        <button type="button" disabled={cartLocked} className="mx-auto mt-4 block cursor-pointer text-sm text-white/80 underline underline-offset-4 disabled:opacity-50"
          onClick={() => void refresh()}>Refresh cart</button>
      </CartSummary>}
    />
  );
}

function LiveCart({ canSignIn = false }: { canSignIn?: boolean }) {
  const {
    state, pending, feedback, selected, sizeEditor, load, change, openSize, closeSize, saveSize,
    previewPrice, toggleSelection,
  } = useGuestCart();
  const items = state.phase === "ready" ? state.cart.items : [];
  const expiresAt = state.phase === "ready" ? state.cart.expiresAt : undefined;
  const prices = useCartPrices(items.map(({ draftId }) => draftId), previewPrice);
  const total = items.reduce((sum, item) => selected.includes(item.draftId)
    ? sum + (prices[item.draftId]?.totalEstimatedPrice ?? item.estimatedPrice) : sum, 0);
  const cartLocked = pending !== null || sizeEditor?.phase === "loading";

  return (
    <CartLayout
      label="Guest cart"
      description={items.length
        ? `${items.length} ${items.length === 1 ? "ring" : "rings"} saved in this guest session.`
        : "Your designed rings will appear here."}
      busy={state.phase === "loading" || pending !== null}
      items={<>
        {state.phase === "loading" && <p role="status" className="text-sm">Loading guest cart…</p>}
        {state.phase === "error" && (
          <div className="rounded-[1.75rem] border border-ring-primary/15 bg-white/60 p-5">
            <p role="alert" className="text-sm text-red-800">{state.message}</p>
            {state.recovery !== "retry" && <p className="mt-3 text-sm">A new guest session starts with an empty cart and consultation history.</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {state.recovery !== "guest-expired" && <button type="button" className={cartButton}
                onClick={() => void load(state.recovery === "cart-expired" ? "current" : "ensure")}>Refresh guest cart</button>}
              {state.recovery !== "retry" && <button type="button" className={cartButton} onClick={() => void load("restart")}>
                Start a new guest session
              </button>}
            </div>
          </div>
        )}
        {pending && <p role="status" className="text-sm">{guestCartPendingLabels[pending]}</p>}
        {state.phase === "ready" && <StudioCartFeedback />}
        {feedback && <p role={feedback.error ? "alert" : "status"} className={cn("text-sm", feedback.error && "text-red-800")}>{feedback.text}</p>}
        <DesignCodePreview scope="guest" disabled={cartLocked || state.phase === "loading"} onSaved={(id) => void load("current", id)} />
        {canSignIn && items.length > 0 && <p className="text-sm text-ring-primary/75">
          <Link href={accountSignInHref(studioCartHref(selected))} className="font-semibold underline underline-offset-4">Sign in</Link> to move your guest rings to your account.
        </p>}
        {expiresAt && items.length > 0 && <p className="text-sm text-ring-primary/70">Guest cart expires <time dateTime={expiresAt}>{formatDateTime(expiresAt)}</time>.</p>}
        {state.phase === "ready" && (items.length ? items.map((item, index) => {
          const selectedItem = selected.includes(item.draftId);
          const price = prices[item.draftId];
          const editor = sizeEditor?.draftId === item.draftId ? sizeEditor : null;
          const editorId = `size-editor-${item.draftId}`;
          const packageName = accountPackageName[item.configuration?.personalizationPackage ?? "NONE"];
          const gemstoneCount = item.configuration?.gemstoneSelections.length ?? 0;
          const canEdit = canEditPlainGuestDraft(item);
          return (
            <CartItemCard
              key={item.draftId}
              index={index}
              name={item.templateName}
              price={price?.totalEstimatedPrice ?? item.estimatedPrice}
              packageName={packageName}
              selected={selectedItem}
              disableToggle={cartLocked || (!selectedItem && selected.length >= 2)}
              onToggle={() => toggleSelection(item.draftId)}
              details={<>
                <Detail label="Material" value={item.materialName} />
                <Detail label="Gemstone" value={gemstoneCount ? `${gemstoneCount} selected` : "None"} />
                <Detail label="Ring size" value={`Size ${item.targetSize}`} />
                <Detail label="Package" value={packageName} />
                {item.configuration?.memoryEnabled && <Detail label="Digital Memory" value="Included" />}
                {item.maintenancePlan && <Detail label="Care plan" value={retailCarePlanLabel} />}
              </>}
            >
              <CartPriceNote price={price} />
              <div className="mt-4 flex min-w-0 flex-wrap items-center gap-2">
                {!editor && item.updatedAt && <Link href={`/design/edit/${item.draftId}?scope=guest`} aria-disabled={cartLocked} tabIndex={cartLocked ? -1 : undefined}
                  className={cn(editButton, cartLocked && "pointer-events-none opacity-60")}>Edit design</Link>}
                {canEdit && !item.updatedAt && <button type="button" className={cartButton} aria-expanded={Boolean(editor)} aria-controls={editor ? editorId : undefined}
                  disabled={pending !== null || (cartLocked && !editor)} onClick={() => editor ? closeSize() : void openSize(item.draftId)}>
                  {editor ? "Cancel size edit" : "Edit size"}
                </button>}
                {canEdit && <button type="button" className={cartButton} disabled={cartLocked}
                  onClick={() => void change({ kind: "duplicate", item })}>Duplicate</button>}
                <button type="button" className={removeButton} disabled={cartLocked} onClick={() => void change({ kind: "remove", item })}>Remove</button>
              </div>
              {editor && (
                <div id={editorId} className="mt-4">
                  {editor.phase === "loading" && <p role="status" className="text-sm">Loading current size…</p>}
                  {editor.phase === "error" && (
                    <>
                      <p role="alert" className="text-sm text-red-800">{editor.message}</p>
                      <button type="button" className={`mt-3 ${cartButton}`} disabled={cartLocked}
                        onClick={() => editor.refreshCart ? void load("current") : void openSize(item.draftId)}>
                        {editor.refreshCart ? "Refresh guest cart" : "Retry size lookup"}
                      </button>
                    </>
                  )}
                  {editor.phase === "ready" && (
                    <form onSubmit={(event) => saveSize(event, item.draftId)} method="post">
                      <fieldset disabled={cartLocked} className="flex min-w-0 flex-wrap items-end gap-3">
                        <label className="grid max-w-full gap-1 text-sm font-semibold">
                          Target size
                          <input
                            className="w-28 max-w-full rounded-lg border border-ring-primary/20 bg-white px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-ring-primary"
                            name="targetSize" type="number" step="any" inputMode="decimal"
                            defaultValue={editor.item.targetSize} required
                          />
                        </label>
                        <button type="submit" className={cartButton}>Save size</button>
                      </fieldset>
                    </form>
                  )}
                </div>
              )}
              <CartSharing scope="guest" draftId={item.draftId} disabled={cartLocked || Boolean(editor)} />
            </CartItemCard>
          );
        }) : <EmptyCart catalogHref="/collection" />)}
      </>}
      summary={state.phase === "ready" && (
        <CartSummary ringCount={selected.length} total={selected.length ? total : null}>
          <CheckoutLink selected={selected} disabled={cartLocked} />
          <p className="mt-3 text-center text-sm text-white/80">Select one or two rings to order.</p>
          {items.length > 0 && (
            <AlertDialog key={state.cart.id}>
              <AlertDialogTrigger asChild>
                <button type="button" disabled={cartLocked}
                  className="mx-auto mt-4 block rounded-sm text-sm text-white/80 underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 disabled:opacity-50">
                  Empty guest cart
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent className="max-w-[calc(100%-2rem)] sm:max-w-sm">
                <AlertDialogHeader>
                  <AlertDialogTitle>Empty your guest cart?</AlertDialogTitle>
                  <AlertDialogDescription>All rings in this cart will be removed.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep rings</AlertDialogCancel>
                  <AlertDialogAction variant="destructive" disabled={cartLocked}
                    onClick={() => void change({ kind: "abandon", cartId: state.cart.id })}>
                    Empty cart
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </CartSummary>
      )}
    />
  );
}

function CheckoutLink({ selected, disabled }: { selected: string[]; disabled: boolean }) {
  const label = <>Continue to checkout <ArrowRight size={14} aria-hidden /></>;
  return selected.length && !disabled ? <Link href={cartCheckoutHref(selected)} className={summaryButton}>{label}</Link>
    : <button type="button" disabled className={summaryButton}>{label}</button>;
}

function CartPriceNote({ price }: { price?: { isValid: boolean; totalEstimatedPrice?: number } }) {
  if (!price || price.isValid) return null;
  return <p className="mt-3 text-sm text-red-800" role="status">
    {price.totalEstimatedPrice ? "The price changed. Open Edit design and save to confirm the new estimate." : "This ring’s current price is unavailable."}
  </p>;
}

function CartSharing({ scope, draftId, disabled }: { scope: "account" | "guest"; draftId: string; disabled: boolean }) {
  return <details className="mt-4 min-w-0 border-t border-ring-primary/10 pt-2">
    <summary className="w-fit cursor-pointer rounded text-sm font-semibold text-ring-primary focus-visible:outline-2 focus-visible:outline-offset-2">
      Share or copy this design
    </summary>
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      <DesignCodeActions scope={scope} draftId={draftId} disabled={disabled} purpose="PREVIEW_LINK" />
      <DesignCodeActions scope={scope} draftId={draftId} disabled={disabled} />
    </div>
  </details>;
}

function StudioCartFeedback() {
  const issue = studioCartError();
  return issue ? <p role="alert" className="rounded-xl border border-ring-accent/35 bg-white/60 p-4 text-sm text-ring-primary">{issue}</p> : null;
}

function CartLayout({ label, heading = "Your cart", description, items, busy, summary, children }: {
  label: string;
  heading?: string;
  description?: string;
  items: ReactNode;
  busy?: boolean;
  summary: ReactNode;
  children?: ReactNode;
}) {
  return (
    <main id="top" className={customerUi.page}>
      <section className="border-b border-ring-primary/8 px-5 pt-8 pb-8 sm:px-8 sm:pt-12 sm:pb-10">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <CustomerPageHeading>{heading}</CustomerPageHeading>
            {label === "GUEST CART" && <p className="mt-2 text-sm text-customer-muted">Guest cart</p>}
          </div>
          {description && <p className="max-w-sm text-sm leading-relaxed text-shop-muted sm:text-right">{description}</p>}
        </div>
      </section>
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[1fr_21rem] lg:py-14">
        <section aria-label="Cart items" aria-busy={busy} className="min-w-0 space-y-4">{items}</section>
        {summary && <aside className="lg:sticky lg:top-24 lg:self-start">{summary}</aside>}
      </div>
      <AccountFooter />
      {children}
    </main>
  );
}

function EmptyCart({ catalogHref }: { catalogHref: string }) {
  return (
    <div className="rounded-[1.75rem] border border-dashed border-ring-primary/18 bg-white/52 px-6 py-16 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-ring-accent/12"><ShoppingBag size={22} /></span>
      <h2 className="mt-5 font-serif text-3xl">Your cart is empty</h2>
      <p className="mt-2 text-sm text-shop-muted">Design a ring and save it to see its exact configuration here.</p>
      <Link href={catalogHref} className={cn(tw.btnPrimary, "mt-7 inline-flex items-center gap-2 px-7 py-3.5")}>
        Browse collections <ArrowRight size={14} />
      </Link>
    </div>
  );
}

function CartSummary({ ringCount, allRings, total, totalLabel = "Estimated total", children }: {
  ringCount: number; allRings?: boolean; total: number | null; totalLabel?: string; children: ReactNode;
}) {
  return (
    <div className="rounded-[1.75rem] border border-ring-primary/10 bg-ring-primary p-6 text-white shadow-[0_24px_70px_rgba(10,21,25,0.14)]">
      <p className={cn(tw.label, "text-ring-accent-soft")}>Summary</p>
      <div className="mt-6 flex items-center justify-between border-b border-white/10 pb-4 text-sm">
        <span className="text-white/55">Ring items</span>
        <span>{ringCount} {allRings ? "saved" : "selected"}</span>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-2 py-5">
        <span className="text-sm text-white/55">{totalLabel}</span>
        <span className="font-serif text-2xl text-ring-accent-soft">{total === null ? "—" : formatVND(total)}</span>
      </div>
      {children}
    </div>
  );
}

function CartItemCard({ name, thumbnail, price, packageName, index, selected, onToggle, disableToggle, details, children }: {
  name: string;
  thumbnail?: string;
  price: number | null;
  packageName: string;
  index: number;
  selected?: boolean;
  onToggle?: () => void;
  disableToggle?: boolean;
  details: ReactNode;
  children?: ReactNode;
}) {
  return (
    <article
      className={cn(
        "group overflow-hidden rounded-[1.75rem] border bg-white/72 shadow-[0_16px_50px_rgba(10,21,25,0.055)] transition-[border-color,opacity] duration-200",
        selected
          ? "border-ring-accent ring-2 ring-ring-accent/12"
          : "border-ring-primary/9",
      )}
    >
      <div className="grid sm:grid-cols-[11.5rem_minmax(0,1fr)]">
        <div className={cn("relative overflow-hidden bg-[#e9e1d5] sm:min-h-full", thumbnail ? "min-h-48" : "min-h-28")}>
          {thumbnail ? (
            <Image src={thumbnail} alt={name} fill sizes="(max-width: 639px) calc(100vw - 40px), 184px"
              className="object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-[1.035]"
            />
          ) : (
            <div className="absolute inset-0 grid place-items-center bg-linear-to-br from-ring-background to-ring-accent/25" aria-hidden="true">
              <ShoppingBag className="text-ring-primary/35" size={25} />
            </div>
          )}
          <span className="absolute top-4 left-4 rounded-full border border-white/25 bg-ring-secondary/90 px-3 py-1 font-sans text-[8px] tracking-[0.2em] text-white uppercase">
            Ring {index + 1}
          </span>
          {onToggle && <button
            type="button"
            onClick={onToggle}
            disabled={disableToggle}
            aria-label={`${selected ? "Deselect" : "Select"} ${name}`}
            aria-pressed={selected}
            className={cn(
              "absolute top-4 right-4 grid size-9 cursor-pointer place-items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-55",
              selected
                ? "border-ring-accent bg-ring-accent text-ring-secondary"
                : "border-white/35 bg-ring-secondary/90 text-white hover:border-ring-accent",
            )}
          >
            {selected ? (
              <Check size={15} />
            ) : (
              <span className="size-2 rounded-full border border-current" />
            )}
          </button>}
        </div>
        <div className="flex min-w-0 flex-col p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-2">
            <div className="min-w-0">
              <p className={cn(tw.label, "text-ring-accent")}>{packageName}</p>
              <h2 className="mt-2 wrap-anywhere font-serif text-3xl">{name}</h2>
            </div>
            <p className="break-words font-serif text-xl">{price === null ? "Estimate unavailable" : formatVND(price)}</p>
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-ring-primary/8 py-4 text-sm">
            {details}
          </dl>
          {children}
        </div>
      </div>
    </article>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] text-shop-muted">{label}</dt>
      <dd className="mt-0.5 wrap-anywhere text-ring-primary">{value || "—"}</dd>
    </div>
  );
}
