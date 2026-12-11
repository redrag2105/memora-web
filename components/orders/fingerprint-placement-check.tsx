"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { accountSignInHref } from "@/lib/account-destination";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { placementCheckInput, placementCheckResultSchema, placementCheckViewSchema } from "@/lib/account-placement-check";
import { studioEngravingReviewHref } from "@/lib/orders/order-return";
import { FingerprintArtwork } from "./fingerprint-artwork";
import { PersonalizationWorkspace } from "./personalization-workspace";
import { EngravingArAdvice } from "./engraving-ar-advice";
import { PersonalizationRingStage } from "./soundwave-studio-layout";
import { StudioConfiguration, studioGrid, studioWorkspace } from "@/components/shop/designer/editorial/studio-layout";
import { StudioProgress } from "@/components/shop/designer/editorial/studio-navigation";
import { useFingerprintStudioSvg } from "./use-soundwave-studio-artwork";
import { StudioDesignReview } from "./studio-design-review";
import type { StudioEngravingPreview } from "@/lib/catalog/studio-engraving";

type PlacementView = z.output<typeof placementCheckViewSchema>;
type Field = keyof PlacementView["initial"];
const fields = ["center", "heightMm", "sizeMm", "rotationDeg"] as const;
const endpoint = "/api/account/orders/placement-check";
const unavailable = "Placement is unavailable. Make sure your fingerprint artwork is confirmed first.";
const errorSchema = z.object({ error: z.string().min(1).max(300) });
const secondary = buttonVariants({ variant: "customer-secondary", size: "customer", className: "w-fit" });
const inputClass = "block min-h-11 w-full rounded-(--radius-action) border border-customer-border/55 bg-customer-surface px-3 text-base tabular-nums focus-visible:outline-2";
const steps = [
  { id: "artwork", label: "Artwork", guide: "Frame your fingerprint and check the rendered crop." },
  { id: "placement", label: "Placement", guide: "Adjust the position, size and angle. Save when you are happy with the placement." },
  { id: "review", label: "Review", guide: "Check the saved engraving and send this ring to Memora for review." },
] as const;

function fromView(view: PlacementView) {
  return Object.fromEntries(fields.map((name) => [name, String(view.initial[name])])) as Record<Field, string>;
}

export function FingerprintPlacementCheck({ orderId, ringId, versionId, designHref, initialReview }: {
  orderId: string; ringId: string; versionId: string; designHref: string; initialReview?: boolean;
}) {
  const [view, setView] = useState<PlacementView>();
  const [values, setValues] = useState<Record<Field, string>>();
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean; signIn?: boolean }>();
  const [pending, setPending] = useState<"load" | "save" | undefined>("load");
  const [locked, setLocked] = useState(false);
  const [artworkDirty, setArtworkDirty] = useState(false);
  const [artworkWriting, setArtworkWriting] = useState(false);
  const [sessionGeneration, setSessionGeneration] = useState(0);
  const [selectedStep, setSelectedStep] = useState<typeof steps[number]["id"] | undefined>(initialReview ? "review" : undefined);
  const [artwork, setArtwork] = useState<{ svg?: string; image?: string; accepted: boolean }>();
  const [reviewBusy, setReviewBusy] = useState(false);
  const active = useRef<AbortController>(null);
  const dirty = Boolean(view && values && fields.some((field) => !values[field].trim() || Number(values[field]) !== view.initial[field]));
  const candidate = useMemo(() => view && values ? placementCheckInput.safeParse({ orderId, ringId, versionId, surfaceId: view.surface.id, revision: view.revision,
    ...Object.fromEntries(fields.map((field) => [field, values[field].trim() ? Number(values[field]) : NaN])) }).data : undefined,
  [orderId, ringId, versionId, view, values]);
  const valid = Boolean(view && candidate && candidate.sizeMm >= view.sizeMm.min && candidate.sizeMm <= view.sizeMm.max &&
    (!view.rotationDeg || (candidate.rotationDeg >= view.rotationDeg.min && candidate.rotationDeg <= view.rotationDeg.max)));
  const live = useDeferredValue(candidate);
  const svg = useFingerprintStudioSvg(locked ? undefined : artwork?.svg);
  const engraving = useMemo<StudioEngravingPreview | undefined>(() => {
    if (!svg || locked) return;
    const datum = view?.datum;
    const placement = live && datum && view?.surface.type === "PLANE" && artwork?.accepted ? {
      offsetUMm: live.center - datum.center, offsetVMm: live.heightMm - datum.heightMm,
      sizeMm: live.sizeMm, rotationDeltaDeg: live.rotationDeg - datum.rotationDeg,
    } : undefined;
    return { kind: "fingerprint", status: "ready", artwork: { kind: "fingerprint", code: "CURRENT", name: "Your fingerprint", sampleSvg: svg, placement } };
  }, [artwork?.accepted, live, locked, svg, view]);
  const step = selectedStep ?? (artwork?.accepted ? "placement" : "artwork");
  const stepIndex = steps.findIndex(({ id }) => id === step);
  const canReview = Boolean(view?.hasPlacement && !dirty && !locked && !artworkDirty && !artworkWriting && !pending);

  const load = useCallback(async () => {
    active.current?.abort();
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(18_000)]);
    active.current = controller;
    setPending("load");
    setFeedback(undefined);
    const query = new URLSearchParams({ order: orderId, ring: ringId, version: versionId });
    const request = () => fetch(`${endpoint}?${query}`, { signal, cache: "no-store", credentials: "same-origin", redirect: "error" });
    try {
      let response = await request();
      if (response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") response = await request();
      const body: unknown = await response.json().catch(() => undefined);
      signal.throwIfAborted();
      if (!response.ok) {
        setView(undefined);
        setFeedback({ text: response.status === 401 ? "Sign in to adjust your engraving." : errorSchema.safeParse(body).data?.error ?? unavailable,
          error: true, signIn: response.status === 401 });
        return;
      }
      const next = placementCheckViewSchema.parse(body);
      setView(next);
      setValues(fromView(next));
      setLocked(false);
    } catch {
      if (!controller.signal.aborted) { setView(undefined); setFeedback({ text: unavailable, error: true }); }
    } finally {
      if (active.current === controller) { active.current = null; setPending(undefined); }
    }
  }, [orderId, ringId, versionId]);

  useEffect(() => {
    const scheduled = new AbortController();
    queueMicrotask(() => { if (!scheduled.signal.aborted) void load(); });
    const reset = () => {
      setView(undefined);
      setValues(undefined);
      setArtworkDirty(false);
      setArtworkWriting(false);
      setSelectedStep(initialReview ? "review" : undefined);
      setArtwork(undefined);
      setSessionGeneration((current) => current + 1);
      void load();
    };
    const sessionChanged = (event: MessageEvent<unknown>) => { if (event.data === accountSessionChanged) reset(); };
    const restored = (event: PageTransitionEvent) => { if (event.persisted) reset(); };
    const channel = getAccountSessionChannel();
    window.addEventListener(accountSessionChanged, reset);
    window.addEventListener("pageshow", restored);
    channel?.addEventListener("message", sessionChanged);
    return () => {
      scheduled.abort();
      active.current?.abort();
      window.removeEventListener(accountSessionChanged, reset);
      window.removeEventListener("pageshow", restored);
      channel?.removeEventListener("message", sessionChanged);
    };
  }, [initialReview, load]);

  async function save(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!view?.canSave || !values || locked || active.current || artworkWriting) return;
    if (!candidate || !valid) {
      setFeedback({ text: "Choose a position, size and rotation within the available ranges.", error: true });
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(36_000)]);
    const request = (method: "POST" | "PUT") => fetch(endpoint, { method, signal, cache: "no-store", credentials: "same-origin", redirect: "error",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(candidate) });
    setPending("save");
    setFeedback(undefined);
    let sent = false;
    function failure(response: Response, body: unknown) {
      if (response.status === 409) { setLocked(true); setView((current) => current && { ...current, preview: undefined }); }
      else if ([401, 403, 404, 410].includes(response.status)) { setView(undefined); setLocked(true); setSessionGeneration((current) => current + 1); }
      else if (sent) setLocked(true);
      setFeedback({ text: errorSchema.safeParse(body).data?.error ?? unavailable, error: true });
    }
    try {
      const validated = await request("POST");
      const checked: unknown = await validated.json().catch(() => undefined);
      signal.throwIfAborted();
      if (!validated.ok) { failure(validated, checked); return; }
      const result = placementCheckResultSchema.parse(checked);
      if (!result.valid) { setFeedback({ text: result.violations.join(" "), error: true }); return; }
      sent = true;
      const response = await request("PUT");
      const body: unknown = await response.json().catch(() => undefined);
      signal.throwIfAborted();
      if (!response.ok) { failure(response, body); return; }
      const next = placementCheckViewSchema.parse(body);
      if (!next.hasPlacement || next.surface.id !== candidate.surfaceId || fields.some((field) => next.initial[field] !== candidate[field])) {
        throw new Error("Unconfirmed placement");
      }
      setView(next);
      setValues(fromView(next));
      setFeedback({ text: "Placement saved." });
      return true;
    } catch {
      if (!controller.signal.aborted) {
        if (sent) setLocked(true);
        setFeedback({ text: sent ? "We couldn’t verify the save. Check the current placement before trying again." : unavailable, error: true });
      }
    } finally {
      if (active.current === controller) { active.current = null; setPending(undefined); }
    }
  }

  const titles = { center: view?.surface.type === "CYLINDER" ? "Around the ring (°)" : "Horizontal position (mm)",
    heightMm: "Vertical position (mm)", sizeMm: "Engraving size (mm)", rotationDeg: "Rotation (°)" };
  const signInHref = accountSignInHref(step === "review" ? studioEngravingReviewHref(orderId, ringId, versionId, "FINGERPRINT", designHref)
    : `/orders/${orderId}/personalize?${new URLSearchParams({ ring: ringId, version: versionId, return: designHref })}`);
  return <PersonalizationWorkspace studio backHref={designHref} title="Fingerprint Studio" ringLabel={view?.ring ? `Ring ${String(view.ring.itemNo).padStart(2, "0")}` : undefined}
    dirty={dirty || artworkDirty || artworkWriting || pending === "save" || reviewBusy}
    onSave={dirty && valid && view?.canSave && !pending && !locked && !artworkDirty && !artworkWriting ? async () => Boolean(await save()) : undefined}>
    <div className={`flex-1 ${studioGrid} ${studioWorkspace}`}>
      <StudioProgress current={step} steps={steps} onSelect={setSelectedStep}
        disabled={(id) => reviewBusy || artworkWriting || pending === "save" ||
          (id === "placement" && !artwork?.accepted) || (id === "review" && !canReview) || (id !== "artwork" && artworkDirty)}
        values={{ artwork: artwork?.accepted ? "Fingerprint confirmed" : "Choose your frame", placement: view?.hasPlacement && !dirty ? "Placement saved" : "Position, size and rotation",
          review: "Saved engraving and submission" }} />
      <PersonalizationRingStage {...{ orderId, ringId, version: versionId }} revision={sessionGeneration} fingerprint engraving={engraving}
        engravingLabel={dirty && view?.datum ? "Live placement preview" : "Fingerprint artwork"} />
      <StudioConfiguration ringId={ringId} step={{ index: stepIndex, total: steps.length, ...steps[stepIndex] }}>
    {feedback?.signIn ? <StorefrontLink className={secondary} href={signInHref}>Sign in to continue</StorefrontLink> :
      <div hidden={step !== "artwork"}>
      <FingerprintArtwork key={sessionGeneration} order={orderId} ring={ringId} version={versionId} buttonClass={secondary}
        onAccepted={() => { setSelectedStep("placement"); void load(); }} onDirty={setArtworkDirty} onWriting={setArtworkWriting} onPreview={setArtwork} />
      </div>}
    {step === "placement" && <section className="min-w-0" aria-label="Engraving placement">
      {pending === "load" && <Skeleton className="mt-3 h-40 w-full" />}
      {view && values && <div className="grid gap-4">
        {!locked && artwork?.image && <figure className="m-0 grid gap-2">
          <div className="relative grid h-32 place-items-center overflow-hidden rounded-lg border border-customer-border/40 bg-ring-background-warm/65">
            <span className="absolute h-px w-full bg-customer-border/60" /><span className="absolute h-full w-px bg-customer-border/60" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={artwork.image} alt="" referrerPolicy="no-referrer" className="absolute size-[64%] object-contain" style={candidate ? {
              transform: `translate(${candidate.center * (view.surface.type === "CYLINDER" ? 0.5 : 9)}%, ${-candidate.heightMm * 9}%) rotate(${-candidate.rotationDeg}deg) scale(${candidate.sizeMm / view.sizeMm.max})`,
            } : undefined} />
          </div>
          <figcaption className="text-xs text-customer-muted">Placement guide · final fit is checked when you save</figcaption>
        </figure>}
        <form onSubmit={(event) => void save(event)} className="min-w-0 space-y-3">
          <fieldset disabled={Boolean(pending || locked || !view.canSave || artworkWriting)} className="grid min-w-0 gap-3 sm:grid-cols-2">
            <legend className="mb-3 text-sm text-customer-muted">{view.surface.type === "CYLINDER" ? "Curved engraving surface" : "Flat engraving surface"}</legend>
            {fields.map((field) => {
              const range = field === "sizeMm" ? view.sizeMm : field === "rotationDeg" ? view.rotationDeg : undefined;
              const update = (value: string) => setValues({ ...values, [field]: value });
              return <div key={field} className="grid content-start gap-1 text-sm">
                <label className="grid gap-1">{titles[field]}<input required className={inputClass} type="number" step="any"
                  min={range?.min} max={range?.max} value={values[field]} onChange={(event) => update(event.currentTarget.value)} /></label>
                {range && range.max > range.min && <input type="range" className="h-9 w-full accent-ring-primary" aria-label={`${titles[field]} slider`}
                  min={range.min} max={range.max} step="any" value={values[field] || range.min} onChange={(event) => update(event.currentTarget.value)} />}
              </div>;
            })}
          </fieldset>
          {!dirty && !locked && !pending && <EngravingArAdvice suggestion={view.arAdvice} />}
          <div className="flex flex-wrap gap-2">
            {view.canSave && <Button type="submit" size="customer" variant="customer-primary" pending={pending === "save"}
              pendingLabel="Saving placement…" disabled={!valid || locked || artworkWriting || (!dirty && view.hasPlacement)}>Save placement</Button>}
            {dirty && !locked && <Button type="button" variant="customer-tertiary" size="customer" disabled={Boolean(pending)} onClick={() => setValues(fromView(view))}>Reset placement</Button>}
            {locked && <Button type="button" variant="customer-secondary" size="customer" onClick={() => void load()}>Check saved placement</Button>}
            {canReview && <Button type="button" variant="customer-secondary" size="customer" onClick={() => setSelectedStep("review")}>Review saved engraving</Button>}
            {view.memoryEnabled && view.hasPlacement && !dirty && !locked && <StorefrontLink href={`${designHref}#ring-memory`} className={secondary}>Open Digital Memory</StorefrontLink>}
          </div>
        </form>
      </div>}
      {feedback && <p role={feedback.error ? "alert" : "status"} className="mt-3 text-sm">{feedback.text}</p>}
      {!view && !pending && !feedback?.signIn && <Button type="button" variant="customer-secondary" size="customer" className="mt-3" onClick={() => void load()}>Check placement again</Button>}
    </section>}
    {step === "review" && !feedback?.signIn && <StudioDesignReview orderId={orderId} ringId={ringId} versionId={versionId} kind="FINGERPRINT" backHref={designHref} onWriting={setReviewBusy} />}
      </StudioConfiguration>
    </div>
  </PersonalizationWorkspace>;
}
