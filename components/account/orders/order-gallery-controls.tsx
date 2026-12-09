"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  defaultGalleryQuery, galleryDates, gallerySorts, normalizeOrderSearch, orderPageWindow, validGalleryRange, validOrderSearch,
  type GalleryQuery,
} from "@/lib/orders/order-gallery-query";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { currentGalleryQuery } from "./order-gallery-navigation";

export function OrdersHeading({ search, guest = false }: { search?: React.ReactNode; guest?: boolean }) {
  return (
    <header className="flex min-w-0 flex-col gap-4 pt-3 pb-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6 sm:pt-5 sm:pb-5">
      <CustomerPageHeading className="text-4xl sm:text-5xl" description={search && "Follow your rings from design to delivery."}>
        {guest ? "Guest orders" : "My orders"}
      </CustomerPageHeading>
      {search}
    </header>
  );
}

export function OrderSearch({ value, reset, onSearch }: { value: string; reset: number; onSearch: (q: string) => void }) {
  const [draft, setDraft] = useState({ value, committed: value, reset });
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const input = useRef<HTMLInputElement>(null);
  const errorId = useId();
  if (draft.committed !== value || draft.reset !== reset) {
    const preserve = draft.reset === reset && normalizeOrderSearch(draft.value) === value;
    setDraft({ committed: value, value: preserve ? draft.value : value, reset });
  }
  useEffect(() => {
    clearTimeout(timeout.current);
    const restore = () => {
      clearTimeout(timeout.current);
      const { q } = currentGalleryQuery();
      setDraft({ value: q, committed: q, reset });
    };
    window.addEventListener("popstate", restore);
    return () => { clearTimeout(timeout.current); window.removeEventListener("popstate", restore); };
  }, [reset]);

  const valid = validOrderSearch(draft.value);
  function update(next: string, immediate = false) {
    clearTimeout(timeout.current);
    setDraft({ committed: value, value: next, reset });
    if (!validOrderSearch(next)) return;
    const commit = () => onSearch(normalizeOrderSearch(next));
    if (immediate) commit();
    else timeout.current = setTimeout(commit, 300);
  }

  return (
    <form role="search" className="relative w-full sm:w-78" onSubmit={(event) => { event.preventDefault(); update(draft.value, true); }}>
      <Search aria-hidden size={17} className="pointer-events-none absolute top-3.5 left-4 text-customer-muted" />
      <Input ref={input} type="text" name="q" aria-label="Search by order number" aria-invalid={!valid} aria-describedby={!valid ? errorId : undefined}
        autoComplete="off" maxLength={120} appearance="customer" placeholder="Search by order number" value={draft.value}
        onChange={(event) => update(event.target.value)} className="rounded-full border-customer-border/45 bg-customer-surface pr-12 pl-11 text-sm" />
      {draft.value && (
        <button type="button" aria-label="Clear search" onClick={() => { update("", true); input.current?.focus(); }}
          className={cn(customerUi.focus, "absolute top-0 right-0 grid size-11 place-items-center rounded-full text-customer-muted hover:text-customer-ink")}>
          <X size={16} aria-hidden />
        </button>
      )}
      {!valid && <p id={errorId} className="pt-1 text-xs text-customer-error">Enter an order number.</p>}
    </form>
  );
}

type FilterValues = Pick<GalleryQuery, "dates" | "from" | "to" | "sort">;

export function OrderFilterPopover({ query, apply }: { query: GalleryQuery; apply: (filters: FilterValues) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<FilterValues>(query);
  const [invalid, setInvalid] = useState(false);
  const id = useId();
  const active = Number(query.dates !== "all") + Number(query.sort !== "newest");
  const field = cn(customerUi.control, "border-customer-border/55 text-sm");
  return (
    <Popover open={open} onOpenChange={(next) => {
      if (next) { setDraft(query); setInvalid(false); }
      setOpen(next);
    }}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={active ? `Filter & sort, ${active} active` : undefined}
          className={cn(customerUi.focus, "inline-flex min-h-11 shrink-0 items-center gap-2 justify-self-end rounded-sm px-1 text-sm font-medium hover:text-customer-muted")}>
          <SlidersHorizontal size={16} aria-hidden /> Filter &amp; sort
          {active > 0 && <span aria-hidden className="size-1.5 rounded-full bg-customer-accent" />}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" motion="slide" sideOffset={8} collisionPadding={12}
        aria-labelledby={id} className="z-[70] max-h-[var(--radix-popover-content-available-height)] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-xl border border-customer-border/30 bg-customer-surface p-4 text-customer-ink shadow-sm ring-0">
        <form className="grid gap-4" onSubmit={(event) => {
          event.preventDefault();
          if (draft.dates === "custom" && !validGalleryRange(draft.from, draft.to)) { setInvalid(true); return; }
          apply({ dates: draft.dates, sort: draft.sort, from: draft.dates === "custom" ? draft.from : undefined,
            to: draft.dates === "custom" ? draft.to : undefined });
          setOpen(false);
        }}>
          <h2 id={id} className="font-sans text-base font-semibold tracking-normal">Filter &amp; sort</h2>
          <label className={customerUi.label}>Order date
            <select className={field} value={draft.dates} onChange={(event) => {
              setDraft({ ...draft, dates: event.target.value as FilterValues["dates"] }); setInvalid(false);
            }}>
              {galleryDates.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          {draft.dates === "custom" && (
            <div className="grid grid-cols-2 gap-2">
              <label className={customerUi.label}>Start date
                <Input type="date" appearance="customer" max={draft.to || undefined} value={draft.from ?? ""} required
                  onChange={(event) => { setDraft({ ...draft, from: event.target.value }); setInvalid(false); }} className="px-2 text-sm" />
              </label>
              <label className={customerUi.label}>End date
                <Input type="date" appearance="customer" min={draft.from || undefined} value={draft.to ?? ""} required
                  onChange={(event) => { setDraft({ ...draft, to: event.target.value }); setInvalid(false); }} className="px-2 text-sm" />
              </label>
              {invalid && <p role="alert" className="col-span-2 text-customer-error">Enter a valid start and end date.</p>}
            </div>
          )}
          <label className={customerUi.label}>Sort by
            <select className={field} value={draft.sort} onChange={(event) => setDraft({ ...draft, sort: event.target.value as FilterValues["sort"] })}>
              {gallerySorts.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <div className="flex justify-between gap-2">
            <Button type="button" variant="customer-tertiary" size="customer" onClick={() => {
              apply({ dates: defaultGalleryQuery.dates, from: undefined, to: undefined, sort: defaultGalleryQuery.sort });
              setOpen(false);
            }}>Reset</Button>
            <Button type="submit" variant="customer-primary" size="customer">Apply</Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

export function OrderPagination({ page, total, select }: { page: number; total: number; select: (page: number) => void }) {
  if (total <= 1) return null;
  const item = cn(customerUi.focus, "grid size-11 shrink-0 place-items-center rounded-md text-sm tabular-nums hover:bg-customer-disabled/60 disabled:opacity-35 disabled:hover:bg-transparent");
  return (
    <nav aria-label="Order history pages" className="flex items-center">
      <button type="button" aria-label="Previous page" className={item} disabled={page <= 1} onClick={() => select(page - 1)}>
        <ChevronLeft size={17} aria-hidden />
      </button>
      {orderPageWindow(page, total).map((part) => typeof part === "number" ? (
        <button key={part} type="button" className={cn(item, part === page && "bg-customer-disabled/70 font-bold")}
          aria-label={`Page ${part}`} aria-current={part === page ? "page" : undefined} onClick={() => select(part)}>{part}</button>
      ) : <span key={part} aria-hidden className="w-4 text-center text-customer-muted">…</span>)}
      <button type="button" aria-label="Next page" className={item} disabled={page >= total} onClick={() => select(page + 1)}>
        <ChevronRight size={17} aria-hidden />
      </button>
    </nav>
  );
}
