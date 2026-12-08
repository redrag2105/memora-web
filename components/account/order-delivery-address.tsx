"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { OrderDeliveryAddressChange } from "./order-delivery-address-change";
import { deliveryAddressInput, deliveryAddressResult } from "@/lib/delivery-address-lookup";

type Input = z.output<typeof deliveryAddressInput>;
type Result = z.output<typeof deliveryAddressResult>;
type Wards = Extract<Result, { result: "wards" }>;
type Checked = Extract<Result, { result: "coverage" }>;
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

export function OrderDeliveryAddress({ scope, panelClass, buttonClass, description, orderId, onChoose }: {
  scope: Scope; panelClass: string; buttonClass: string; description?: string; orderId?: string;
  onChoose?: (address: NonNullable<Checked["checkout"]>) => void;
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
        {open ? "Close address lookup" : orderId ? "Check or change delivery address" : "Check a delivery address"}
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
            <select className={inputClass} value={selectedWard} disabled={pending !== null} onChange={(event) => {
              setSelectedWard(event.target.value); setView(undefined); setError("");
            }}>
              <option value="">All supported wards and communes</option>
              {wards.wards.map(({ code, nameWithType }) => <option key={code} value={code}>{nameWithType}</option>)}
            </select>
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
                  ...(onChoose ? { forCheckout: true } : orderId && scope !== "guest-cart" && { forChange: true }) }))}>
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
              <OrderDeliveryAddressChange key={view.review.proof} orderId={orderId} scope={scope} review={view.review} buttonClass={buttonClass} />
            )}
            {view.checkout && onChoose && pending === null && <button type="button" className={buttonClass}
              onClick={() => { if (view.checkout) onChoose(view.checkout); }}>Use this address</button>}
            {onChoose && view.coverage === "served" && !view.checkout && <p>Search for and select a complete street address to use it for delivery.</p>}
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
