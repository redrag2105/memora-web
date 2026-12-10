"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { buttonVariants } from "@/components/ui/button";
import { useStorefrontNavigation } from "@/components/page-transition-layer";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { accountSignInHref } from "@/lib/account-destination";
import { CustomerAccess } from "@/components/ui/customer-access";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { placementCheckResultSchema, placementCheckViewSchema } from "@/lib/account-placement-check";
import { FingerprintArtwork } from "./fingerprint-artwork";
import { backToRingFolio, useDirtyOrderNavigation } from "@/components/account/orders/use-dirty-order-navigation";

type PlacementView = z.output<typeof placementCheckViewSchema>;
type Result = z.output<typeof placementCheckResultSchema>;
type Context =
  | { state: "loading" }
  | { state: "ready"; view: PlacementView }
  | { state: "error"; message: string; signIn?: true };
type Check =
  | { state: "idle" }
  | { state: "checking" | "saving" | "saved" }
  | { state: "done"; result: Result }
  | { state: "error"; message: string };

const endpoint = "/api/account/orders/placement-check";
const unavailable = "Placement information is temporarily unavailable. Please try again.";
const signInMessage = "Sign in to check placement for this ring.";
const errorSchema = z.object({ error: z.string().min(1).max(300) });
const buttonClass = buttonVariants({ variant: "customer-secondary", size: "customer", className: "w-fit" });
const primaryAction = buttonVariants({ variant: "customer-primary", size: "customer", className: "w-fit" });
const inputClass = "mt-1 block w-full rounded-lg border border-ring-primary/20 bg-white px-3 py-2 text-base text-ring-primary focus-visible:outline-2 focus-visible:outline-ring-primary";
const numberFormat = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 20 });

function rangeLabel({ min, max }: { min: number; max: number }, unit: string) {
  return `${numberFormat.format(min)}–${numberFormat.format(max)} ${unit}`;
}

function errorMessage(payload: unknown) {
  return errorSchema.safeParse(payload).data?.error ?? unavailable;
}

function readNumeric(fields: FormData, name: string) {
  const raw = fields.get(name);
  return typeof raw === "string" && raw.trim() ? Number(raw) : NaN;
}

export function FingerprintPlacementCheck({ orderId, ringId, versionId, designHref }: {
  orderId: string; ringId: string; versionId: string; designHref: string;
}) {
  const navigate = useStorefrontNavigation();
  const [context, setContext] = useState<Context>({ state: "loading" });
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const [dirty, setDirty] = useState(false);
  const [leave, setLeave] = useState<{ run: () => void }>();
  const activeRequest = useRef<AbortController | null>(null);
  const allowNavigation = useDirtyOrderNavigation(dirty, (run) => setLeave({ run }));
  const backToDesign = () => backToRingFolio(designHref, () => navigate?.(designHref));

  const load = useCallback(async () => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    setContext({ state: "loading" });
    setCheck({ state: "idle" });
    setDirty(false);
    const query = new URLSearchParams({ order: orderId, ring: ringId, version: versionId });
    const request = () => fetch(`${endpoint}?${query}`, {
      signal, cache: "no-store", credentials: "same-origin", redirect: "error",
    });
    try {
      let response = await request();
      if (response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") {
        signal.throwIfAborted();
        response = await request();
      }
      const payload: unknown = await response.json().catch(() => undefined);
      signal.throwIfAborted();
      if (response.status === 401) setContext({ state: "error", message: signInMessage, signIn: true });
      else if (!response.ok) setContext({ state: "error", message: errorMessage(payload) });
      else setContext({ state: "ready", view: placementCheckViewSchema.parse(payload) });
    } catch {
      if (!signal.aborted) setContext({ state: "error", message: unavailable });
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  }, [orderId, ringId, versionId]);

  useEffect(() => {
    const scheduled = new AbortController();
    void Promise.resolve().then(() => {
      if (!scheduled.signal.aborted) void load();
    });
    const channel = getAccountSessionChannel();
    const sessionChanged = (event: MessageEvent<unknown>) => {
      if (event.data === accountSessionChanged) void load();
    };
    const pageRestored = (event: PageTransitionEvent) => {
      if (event.persisted) void load();
    };
    channel?.addEventListener("message", sessionChanged);
    window.addEventListener("pageshow", pageRestored);
    return () => {
      scheduled.abort();
      activeRequest.current?.abort();
      channel?.removeEventListener("message", sessionChanged);
      window.removeEventListener("pageshow", pageRestored);
    };
  }, [load]);

  async function checkPlacement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (context.state !== "ready" || activeRequest.current) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const save = submitter instanceof HTMLButtonElement && submitter.value === "save";
    const fields = new FormData(event.currentTarget);
    const center = readNumeric(fields, "center");
    const heightMm = readNumeric(fields, "heightMm");
    const sizeMm = readNumeric(fields, "sizeMm");
    const rotationDeg = readNumeric(fields, "rotationDeg");
    if (![center, heightMm, sizeMm, rotationDeg].every(Number.isFinite) || sizeMm <= 0) {
      setCheck({ state: "error", message: "Enter a valid number in each field and a positive engraving size." });
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    setCheck({ state: save ? "saving" : "checking" });
    try {
      const response = await fetch(endpoint, {
        method: save ? "PUT" : "POST",
        signal,
        cache: "no-store",
        credentials: "same-origin",
        redirect: "error",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId, ringId, versionId, revision: context.view.revision, surfaceId: context.view.surface.id,
          center, heightMm, sizeMm, rotationDeg,
        }),
      });
      const payload: unknown = await response.json().catch(() => undefined);
      signal.throwIfAborted();
      if ([401, 403, 404, 409, 410].includes(response.status) || (save && response.status >= 500)) {
        setContext(response.status === 401
          ? { state: "error", message: signInMessage, signIn: true }
          : { state: "error", message: errorMessage(payload) });
        setCheck({ state: "idle" });
      } else if (!response.ok) setCheck({ state: "error", message: errorMessage(payload) });
      else if (save) {
        setContext({ state: "ready", view: placementCheckViewSchema.parse(payload) });
        setDirty(false);
        setCheck({ state: "saved" });
      } else setCheck({ state: "done", result: placementCheckResultSchema.parse(payload) });
    } catch {
      if (!signal.aborted) {
        if (save) {
          setContext({ state: "error", message: "The save could not be confirmed. Reload the ring settings." });
          setCheck({ state: "idle" });
        } else setCheck({ state: "error", message: unavailable });
      }
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  }

  return (
    <main className="min-h-svh bg-ring-background px-5 py-8 text-ring-primary sm:px-8 sm:py-12">
      <div className="mx-auto max-w-[1160px]">
        <Link href={designHref} data-order-navigation className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4 aria-disabled:pointer-events-none aria-disabled:opacity-60"
          aria-disabled={check.state === "saving"} onNavigate={(event) => {
            event.preventDefault();
            if (check.state === "saving") return;
            if (dirty) setLeave({ run: backToDesign });
            else backToDesign();
          }}>Back to your design</Link>
        <h1 className="mt-5 font-serif text-4xl leading-tight sm:text-5xl">Fingerprint placement</h1>
        <p className="mt-3 text-sm text-ring-primary/75">Check the position, size and rotation of your fingerprint engraving.</p>
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1fr_1.1fr]">
          <FingerprintArtwork order={orderId} ring={ringId} version={versionId} buttonClass={buttonClass} onAccepted={() => void load()} />
        <section
          className="min-w-0 border-t border-ring-primary/15 pt-4 sm:pt-6"
          aria-label="Engraving placement"
          aria-busy={context.state === "loading" || check.state === "checking" || check.state === "saving"}
        >
          {context.state === "loading" && <p role="status">Loading engraving placement…</p>}
          {context.state === "error" && (context.signIn
            ? <CustomerAccess title="Continue editing this ring" description={context.message}
              href={accountSignInHref(`/orders/${orderId}/personalize?${new URLSearchParams({ ring: ringId, version: versionId, return: designHref })}`)} />
            : <>
              <p role="alert" className="wrap-anywhere text-sm">{context.message}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" className={buttonClass} onClick={() => void load()}>Reload placement</button>
              </div>
            </>
          )}
          {context.state === "ready" && (
            <form key={context.view.revision} onSubmit={(event) => void checkPlacement(event)} onChange={(event) => {
              const fields = new FormData(event.currentTarget);
              const initial = context.view.initial;
              setDirty((["center", "heightMm", "sizeMm", "rotationDeg"] as const).some((name) => readNumeric(fields, name) !== initial[name]));
              setCheck({ state: "idle" });
            }}>
              <fieldset disabled={check.state === "checking" || check.state === "saving"} className="min-w-0">
                <legend className="text-base font-semibold">
                  {context.view.surface.type === "CYLINDER" ? "Curved engraving surface" : "Flat engraving surface"}
                </legend>
                <div className="mt-4 grid min-w-0 gap-4 sm:grid-cols-2">
                  <label className="min-w-0 text-sm font-medium">
                    {context.view.surface.type === "CYLINDER" ? "Centre angle (°)" : "Horizontal centre (mm)"}
                    <input required name="center" type="number" step="any" defaultValue={context.view.initial.center} className={inputClass} />
                  </label>
                  <label className="min-w-0 text-sm font-medium">
                    Vertical centre (mm)
                    <input required name="heightMm" type="number" step="any" defaultValue={context.view.initial.heightMm} className={inputClass} />
                  </label>
                  <label className="min-w-0 text-sm font-medium">
                    Engraving size (mm)
                    <input required name="sizeMm" type="number" step="any" defaultValue={context.view.initial.sizeMm} className={inputClass}
                      aria-describedby="engraving-size-range" />
                    <span id="engraving-size-range" className="mt-1 block text-xs font-normal text-ring-primary/75">
                      Allowed range {rangeLabel(context.view.sizeMm, "mm")}
                    </span>
                  </label>
                  <label className="min-w-0 text-sm font-medium">
                    Rotation (°)
                    <input required name="rotationDeg" type="number" step="any" defaultValue={context.view.initial.rotationDeg} className={inputClass}
                      aria-describedby={context.view.rotationDeg ? "engraving-rotation-range" : undefined} />
                    {context.view.rotationDeg && (
                      <span id="engraving-rotation-range" className="mt-1 block text-xs font-normal text-ring-primary/75">
                        Allowed range {rangeLabel(context.view.rotationDeg, "°")}
                      </span>
                    )}
                  </label>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  <button type="submit" className={buttonClass}>
                    {check.state === "checking" ? "Checking placement…" : "Check placement"}
                  </button>
                  {context.view.canSave && <button type="submit" value="save" className={primaryAction}>
                    {check.state === "saving" ? "Saving placement…" : "Save to this ring"}
                  </button>}
                </div>
              </fieldset>
              {check.state === "saved" && <div role="status" className="mt-4 text-sm">
                <p>Placement saved to this ring’s draft.</p>
                <Link className={`${buttonClass} mt-3`} href={designHref}
                  onNavigate={(event) => { event.preventDefault(); backToDesign(); }}>Review saved engraving</Link>
              </div>}
              {check.state === "error" && <p role="alert" className="mt-4 wrap-anywhere text-sm">{check.message}</p>}
              {check.state === "done" && (
                <div role="status" className="mt-4 wrap-anywhere text-sm">
                  {check.result.valid ? <p>These settings passed the placement check.</p> : (
                    <>
                      <p className="font-semibold">Adjust these values and check again.</p>
                      <ul className="mt-2 list-disc space-y-1 pl-5">
                        {check.result.violations.map((message) => <li key={message}>{message}</li>)}
                      </ul>
                    </>
                  )}
                </div>
              )}
            </form>
          )}
        </section>
        </div>
        <AlertDialog open={Boolean(leave)} onOpenChange={(open) => { if (!open) setLeave(undefined); }}>
          <AlertDialogContent appearance="customer">
            <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
            <AlertDialogDescription>Your changes to this placement haven’t been saved.</AlertDialogDescription>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep editing</AlertDialogCancel>
              <AlertDialogAction onClick={() => { if (leave) allowNavigation(leave.run); setLeave(undefined); }}>Leave placement</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </main>
  );
}
