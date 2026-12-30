"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Combobox } from "@base-ui/react/combobox";
import { CircleAlert, MapPin, Search } from "lucide-react";
import { z } from "zod";
import { OrderDeliveryAddressChange } from "./order-delivery-address-change";
import { deliveryAddressInput, deliveryAddressResult } from "@/lib/delivery-address-lookup";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import checkoutStyles from "@/components/cart/checkout.module.css";

type Input = z.output<typeof deliveryAddressInput>;
type Result = z.output<typeof deliveryAddressResult>;
type Wards = Extract<Result, { result: "wards" }>;
type Checked = Extract<Result, { result: "coverage" }>;
type Suggestion = Extract<Result, { result: "suggestions" }>["items"][number];
type SearchResults = { query: string; items: Suggestion[]; error?: string };
const unavailable = "Address lookup is temporarily unavailable. Try again.";
const inputClass = "min-w-0 w-full rounded-lg border border-ring-primary/20 bg-white px-3 py-2.5";
const errorBody = z.object({ error: z.string().min(1).max(250) });
const lookupPaths = {
  account: "/api/account/orders/delivery-address",
  guest: "/api/guest/orders/delivery-address",
  "guest-cart": "/api/guest/cart/delivery-address",
};
type Scope = keyof typeof lookupPaths;
const distanceFormat = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });
const coverageText: Record<Checked["coverage"], string> = {
  served: "This address is within the home delivery area.",
  OFF_ROAD: "This location is too far from a mapped road. Search for a street address.",
  TOO_FAR: "This address is beyond the delivery distance from the Store.",
  OUTSIDE_PROVINCE: "This address is outside the supported Ho Chi Minh City area.",
  ROUTING_UNAVAILABLE: "Road coverage could not be checked right now. Try checking again later.",
  unconfirmed: "The delivery area could not be confirmed for this address.",
};

async function lookup(scope: Scope, input: Input, signal: AbortSignal): Promise<Result> {
  signal.throwIfAborted();
  const response = await fetch(lookupPaths[scope], {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
    cache: "no-store", credentials: "same-origin", redirect: "error", signal,
  }).catch(() => { throw new Error(unavailable); });
  const data: unknown = await response.json().catch(() => null);
  signal.throwIfAborted();
  if (!response.ok) throw new Error(errorBody.safeParse(data).data?.error ?? unavailable);
  const result = deliveryAddressResult.parse(data);
  const expected = input.action === "suggest" ? "suggestions" : input.action === "wards" ? "wards" : "coverage";
  if (result.result !== expected) throw new Error(unavailable);
  return result;
}

function location(signal: AbortSignal): Promise<Extract<Input, { action: "reverse" }>> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Location is unavailable in this browser. Search for an address instead."));
      return;
    }
    const abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      signal.removeEventListener("abort", abort);
      if (!signal.aborted) resolve({ action: "reverse", latitude: coords.latitude, longitude: coords.longitude });
    }, (error) => {
      signal.removeEventListener("abort", abort);
      reject(new Error(error.code === error.PERMISSION_DENIED
        ? "Location permission was denied. You can search for an address instead."
        : "Your location could not be found. Search for an address instead."));
    }, { timeout: 10_000, maximumAge: 0 });
  });
}

export function CheckoutDeliveryAddress({ scope, active: isActive, error, onSearchChange, onChoose, onCheckState }: {
  scope: "account" | "guest-cart"; active: boolean; error?: string; onSearchChange: () => void;
  onChoose: (address: NonNullable<Checked["checkout"]>, roadDistanceKm?: number) => void;
  onCheckState?: (state: "checking" | "unsupported" | "unavailable") => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Suggestion | null>(null);
  const [results, setResults] = useState<SearchResults>();
  const [coverage, setCoverage] = useState<{ error: string; retry?: boolean }>();
  const [wasActive, setWasActive] = useState(isActive);
  const active = useRef<AbortController | null>(null);
  const query = search.trim();
  const matching = results?.query === query ? results : undefined;
  const items = matching?.items ?? [];
  const checking = selected !== null && !coverage;
  const issue = coverage?.error ?? error;
  if (isActive !== wasActive) {
    setWasActive(isActive);
    if (!isActive) {
      setOpen(false);
      setSelected(null);
      setCoverage(undefined);
    }
  }

  useEffect(() => {
    if (!isActive || selected || query.length < 3 || matching) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await lookup(scope, { action: "suggest", text: query },
          AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]));
        if (response.result === "suggestions" && !controller.signal.aborted) setResults({ query, items: response.items });
      } catch {
        if (!controller.signal.aborted) setResults({ query, items: [], error: unavailable });
      }
    }, 320);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [isActive, matching, query, scope, selected]);
  useEffect(() => () => active.current?.abort(), [isActive]);

  async function choose(item: Suggestion) {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    onSearchChange();
    onCheckState?.("checking");
    setSelected(item);
    setSearch(item.display);
    setOpen(false);
    setCoverage(undefined);
    try {
      const response = await lookup(scope, { action: "place", refId: item.refId, forCheckout: true },
        AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]));
      if (controller.signal.aborted || response.result !== "coverage") return;
      if (response.coverage === "served" && response.checkout) onChoose(response.checkout, response.roadDistanceKm);
      else {
        const retry = response.coverage === "ROUTING_UNAVAILABLE" || response.coverage === "unconfirmed";
        onCheckState?.(retry ? "unavailable" : "unsupported");
        setCoverage({ error: response.coverage === "served"
          ? "Choose a complete street address with a house number." : coverageText[response.coverage], retry });
      }
    } catch (failure) {
      if (!controller.signal.aborted) {
        onCheckState?.("unavailable");
        setCoverage({
          error: failure instanceof Error && !(failure instanceof z.ZodError) ? failure.message : unavailable, retry: true,
        });
      }
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  return <div className="min-w-0" aria-busy={checking}>
    <Combobox.Root<Suggestion> items={items} filter={null} value={selected} inputValue={search}
      itemToStringLabel={(item) => item.display} isItemEqualToValue={(left, right) => left.refId === right.refId}
      open={isActive && open && !selected && query.length >= 3} onOpenChange={setOpen}
      onInputValueChange={(value, { reason }) => {
        if (reason !== "input-change" && reason !== "input-clear") return;
        onSearchChange();
        active.current?.abort();
        active.current = null;
        if (value.trim() !== query || selected) setResults(undefined);
        setSelected(null);
        setCoverage(undefined);
        setSearch(value);
        setOpen(true);
      }}
      onValueChange={(item, { reason }) => { if (item && reason === "item-press") void choose(item); }}>
      <label htmlFor={id} className={customerUi.label}>Street address</label>
      <div className="relative mt-1.5">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-customer-muted" aria-hidden />
        <Combobox.Input ref={input} id={id} name="checkoutAddress" placeholder="House number and street" maxLength={200} autoComplete="off"
          aria-describedby={issue ? `${id}-hint ${id}-issue` : `${id}-hint`} aria-invalid={Boolean(issue) || undefined}
          className={cn(customerUi.control, checkoutStyles.field, "w-full pl-10")} />
      </div>
      <Combobox.Portal>
        <Combobox.Positioner sideOffset={5} collisionPadding={12} collisionAvoidance={{ side: "flip", align: "shift", fallbackAxisSide: "none" }}
          className={cn(checkoutStyles.palette, "z-70 w-(--anchor-width)")}>
          <Combobox.Popup className="max-h-[min(15rem,var(--available-height))] overflow-hidden rounded-xl border border-customer-border/60 bg-customer-surface shadow-[0_10px_24px_#2e281925] data-starting-style:translate-y-1 data-starting-style:opacity-0 data-ending-style:opacity-0 motion-safe:transition-[opacity,transform] motion-safe:duration-150">
            {!items.length && <Combobox.Empty className="px-3.5 py-3 text-sm text-customer-muted" role="status">
              {matching ? matching.error ? "Search unavailable." : "No matching address. Check the house number and street name." : "Searching addresses…"}
            </Combobox.Empty>}
            <Combobox.List data-lenis-prevent aria-label="Address suggestions"
              className="max-h-[min(15rem,var(--available-height))] overflow-y-auto overscroll-contain p-1.5 empty:p-0">
              {(item: Suggestion) => <Combobox.Item key={item.refId} value={item}
                className="flex min-w-0 cursor-pointer items-start gap-2.5 rounded-lg px-3 py-2.5 text-sm data-highlighted:bg-ring-background-warm">
                <MapPin className="mt-0.5 size-4 shrink-0 text-customer-secondary" aria-hidden />
                <span className="min-w-0 wrap-anywhere">{item.display}
                  {item.oldDisplay && <span className="mt-0.5 block text-xs text-customer-muted">Former address · {item.oldDisplay}</span>}
                </span>
              </Combobox.Item>}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
    <p id={`${id}-hint`} className="mt-1.5 text-xs text-customer-muted">Home delivery in supported areas of Ho Chi Minh City</p>
    {matching?.error && !selected && <p className="mt-2 text-sm text-customer-error" role="status">
      {matching.error} <button type="button" className="cursor-pointer font-semibold underline underline-offset-4"
        onClick={() => { setResults(undefined); input.current?.focus(); setOpen(true); }}>Retry address search</button>
    </p>}
    {checking && <p role="status" className="mt-2 text-sm text-customer-muted">Checking delivery coverage…</p>}
    {issue && <div className="mt-1 flex flex-wrap items-center gap-x-3">
      <p id={`${id}-issue`} role="status" className={checkoutStyles.fieldError}><CircleAlert size={14} aria-hidden />{issue}</p>
      {selected && coverage?.retry && <button type="button" className="min-h-11 cursor-pointer text-sm font-semibold underline underline-offset-4"
        onClick={() => void choose(selected)}>Try again</button>}
    </div>}
  </div>;
}

export function OrderDeliveryAddress({ scope, panelClass, buttonClass, description, orderId, onSaving }: {
  scope: Scope; panelClass: string; buttonClass: string; description?: string; orderId?: string; onSaving?: (saving: boolean) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<Input["action"] | null>(null);
  const [wards, setWards] = useState<Wards>();
  const [wardError, setWardError] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedWard, setSelectedWard] = useState("");
  const [view, setView] = useState<Exclude<Result, Wards>>();
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function run(action: Input["action"], prepare: (signal: AbortSignal) => Input | Promise<Input>) {
    if (active.current) return;
    const request = new AbortController();
    active.current = request;
    setPending(action);
    setError("");
    if (action === "wards") setWardError(false);
    if (action === "suggest" || action === "reverse") setView(undefined);
    try {
      const result = await lookup(scope, await prepare(request.signal), request.signal);
      if (request.signal.aborted) return;
      if (result.result === "wards") setWards(result);
      else setView(result);
    } catch (failure) {
      if (!request.signal.aborted) {
        if (action === "wards") setWardError(true);
        else setError(failure instanceof Error && !(failure instanceof z.ZodError) ? failure.message : unavailable);
      }
    } finally {
      if (active.current === request) {
        active.current = null;
        setPending(null);
      }
    }
  }

  function toggle() {
    if (open) {
      active.current?.abort();
      active.current = null;
      setPending(null);
      setView(undefined);
      setSearch("");
      setSelectedWard("");
      setError("");
      setOpen(false);
    } else {
      setOpen(true);
      if (!wards) void run("wards", () => ({ action: "wards" }));
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const input = deliveryAddressInput.safeParse({ action: "suggest", text: search, wardCode: selectedWard || undefined });
    if (!input.success) {
      setView(undefined);
      setError("Enter at least 3 characters of a street address.");
      return;
    }
    void run("suggest", () => input.data);
  }

  return (
    <section className={`${panelClass} min-w-0`} aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`} className="text-lg font-semibold">{orderId ? "Delivery address" : "Home delivery area"}</h3>
      {description && <p className="mt-2 text-sm text-shop-muted">{description}</p>}
      <button type="button" className={`${buttonClass} mt-3`} aria-expanded={open} aria-controls={`${id}-lookup`} onClick={toggle}>
        {open ? "Close address lookup" : orderId ? "Check or change address" : "Check a delivery address"}
      </button>
      {open && <div id={`${id}-lookup`} className="mt-4 min-w-0 space-y-4" aria-busy={pending !== null}>
        <form className="grid max-w-lg gap-3" onSubmit={submit}>
          <label className="grid min-w-0 gap-1 text-sm font-medium">
            Street address
            <input className={inputClass} value={search} onChange={(event) => {
              setSearch(event.target.value); setView(undefined); setError("");
            }} minLength={3} maxLength={200} required disabled={pending !== null} autoComplete="off" />
          </label>
          {wards && <label className="grid min-w-0 gap-1 text-sm font-medium">
            Ward or commune (optional)
            <Select value={selectedWard || "all"} disabled={pending !== null} onValueChange={(ward) => {
              setSelectedWard(ward === "all" ? "" : ward); setView(undefined); setError("");
            }}>
              <SelectTrigger className={inputClass} aria-label="Ward or commune"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All supported wards and communes</SelectItem>
                {wards.wards.map(({ code, nameWithType }) => <SelectItem key={code} value={code}>{nameWithType}</SelectItem>)}
              </SelectContent>
            </Select>
          </label>}
          {wardError && <p className="wrap-anywhere text-sm">Ward filters are unavailable. You can still search by address.</p>}
          <div className="flex min-w-0 flex-wrap gap-2">
            <button className={buttonClass} type="submit" disabled={pending !== null}>Search addresses</button>
            <button className={buttonClass} type="button" disabled={pending !== null} onClick={() => void run("reverse", location)}>
              Check my current location
            </button>
          </div>
        </form>
        {pending && <p role="status" className="text-sm">{pending === "wards" ? "Loading wards…" : pending === "suggest" ? "Searching…" : "Checking delivery coverage…"}</p>}
        {error && <p role="alert" className="wrap-anywhere text-sm text-red-800">{error}</p>}
        {view?.result === "suggestions" && (view.items.length ? (
          <ul className="grid min-w-0 max-w-lg gap-2" aria-label="Address suggestions">
            {view.items.map((item) => <li key={item.refId} className="min-w-0">
              <button className="w-full min-w-0 rounded-lg border border-ring-primary/20 bg-white px-3 py-2.5 text-left text-sm wrap-anywhere disabled:opacity-60"
                type="button" disabled={pending !== null} onClick={() => void run("place", () => ({ action: "place", refId: item.refId,
                  ...(orderId && scope !== "guest-cart" && { forChange: true }) }))}>
                {item.display}
                {item.oldDisplay && <span className="mt-1 block text-xs text-shop-muted">Former address · {item.oldDisplay}</span>}
              </button>
            </li>)}
          </ul>
        ) : <p role="status" className="text-sm">No matching address. Check the street name or try another ward.</p>)}
        {view?.result === "coverage" && (
          <div className="max-w-lg min-w-0 space-y-1 rounded-lg border border-ring-primary/20 bg-white p-3 text-sm wrap-anywhere">
            <div className="space-y-1" role="status">
              <p className="font-semibold">{view.display}</p>
              {view.oldDisplay && <p>Former address · {view.oldDisplay}</p>}
              <p>{coverageText[view.coverage]}</p>
              {view.roadDistanceKm !== undefined && <p>Road distance from Store · {distanceFormat.format(view.roadDistanceKm)} km</p>}
            </div>
            {view.review && orderId && scope !== "guest-cart" && pending === null && (
              <OrderDeliveryAddressChange onSaving={onSaving} key={view.review.proof} orderId={orderId} scope={scope} review={view.review} buttonClass={buttonClass} />
            )}
            {view.coverage === "served" && !view.review && orderId && (
              <p>To request a change, search for and select a complete street address.</p>
            )}
          </div>
        )}
        <p className="text-xs text-shop-muted wrap-anywhere">{wards?.attribution ?? "Address data provided by VietMap"}</p>
      </div>}
    </section>
  );
}
