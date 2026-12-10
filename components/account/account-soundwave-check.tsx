"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { z } from "zod";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { placementCheckResultSchema, soundwavePlacementCheckInput, soundwavePlacementCheckViewSchema } from "@/lib/account-placement-check";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { parseStudioEngravingStyles } from "@/lib/catalog/studio-engraving";
import { Button } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { Skeleton } from "@/components/ui/skeleton";
import { PrivateSoundwaveTimeline } from "@/components/orders/private-soundwave-timeline";
import { SavedEngravingPreview } from "@/components/orders/saved-engraving-preview";
import { EngravingArAdvice } from "@/components/orders/engraving-ar-advice";
import { PersonalizationWorkspace } from "@/components/orders/personalization-workspace";
import { useOrderWritesBlocked } from "./orders/order-write-scope";

type Context = z.output<typeof soundwavePlacementCheckViewSchema>;
type Selection = Pick<Context, "segmentStartMs" | "waveStyle">;
const endpoint = "/api/account/orders/placement-check";
const unavailable = "SoundWave settings could not be loaded. Try again.";
const errorSchema = z.object({ error: z.string().max(300), code: z.string().optional() });
const labels = { CLASSIC: "Classic", HAIRLINE: "Hairline", OSCILLOSCOPE: "Oscilloscope" };
const arLabels = {
  TOT: ["Good AR scan quality", "bg-emerald-100 text-emerald-900"],
  DAT: ["Suitable for AR scanning", "bg-emerald-50 text-emerald-900"],
  YEU: ["AR may be difficult to scan", "bg-amber-100 text-amber-900"],
  KHONG_QUET_DUOC: ["Very difficult to scan with AR", "bg-orange-100 text-orange-900"],
  PENDING: ["Checking AR scan quality…", "bg-ring-background-warm text-customer-muted"],
};

export function AccountSoundwaveCheck({ orderId, ringId, versionId, backHref }: {
  orderId: string; ringId: string; versionId: string; backHref: string;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [context, setContext] = useState<Context>();
  const [selection, setSelection] = useState<Selection>();
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const [pending, setPending] = useState<"load" | "save" | undefined>("load");
  const [locked, setLocked] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [checked, setChecked] = useState<{ key: string; valid: boolean; message?: string }>();
  const active = useRef<AbortController>(null);
  const stylesResponse = useCatalogRequest("/api/engraving-examples/soundwave?view=styles");
  const styles = parseStudioEngravingStyles("soundwave", stylesResponse.data)?.options;
  const dirty = Boolean(context && selection && (selection.segmentStartMs !== context.segmentStartMs || selection.waveStyle !== context.waveStyle));
  const validationInput = context?.canSave && selection ? JSON.stringify({
    package: "SOUNDWAVE", orderId, ringId, versionId, revision: context.revision, ...selection,
  }) : undefined;
  const validation = checked?.key === validationInput ? checked : undefined;
  useEffect(() => {
    if (!validationInput || dragging || locked || writesBlocked || pending || (context?.hasPlacement && !dirty)) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      let result: z.output<typeof placementCheckResultSchema> | undefined;
      try {
        const response = await fetch(endpoint, {
          method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
          body: validationInput, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]),
        });
        if (response.ok) result = placementCheckResultSchema.safeParse(await response.json()).data;
      } catch { /* The user can refresh current ring settings and retry validation. */ }
      if (!controller.signal.aborted) setChecked({ key: validationInput, valid: result?.valid === true,
        message: result?.valid ? undefined : result?.violations.join(" ") || "Couldn’t check this selection. Refresh recording to try again." });
    }, 400);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [validationInput, dragging, locked, writesBlocked, pending, context?.hasPlacement, dirty]);
  const initialize = useEffectEvent(() => { void run(false); });
  useEffect(() => {
    const scheduled = new AbortController();
    queueMicrotask(() => { if (!scheduled.signal.aborted) initialize(); });
    const refreshSession = () => {
      active.current?.abort();
      active.current = null;
      setContext((previous) => previous && { ...previous, recording: undefined, preview: undefined });
      initialize();
    };
    const message = (event: MessageEvent<unknown>) => { if (event.data === accountSessionChanged) refreshSession(); };
    const restored = (event: PageTransitionEvent) => { if (event.persisted) refreshSession(); };
    const channel = getAccountSessionChannel();
    window.addEventListener(accountSessionChanged, refreshSession);
    window.addEventListener("pageshow", restored);
    channel?.addEventListener("message", message);
    return () => {
      scheduled.abort();
      active.current?.abort();
      active.current = null;
      window.removeEventListener(accountSessionChanged, refreshSession);
      window.removeEventListener("pageshow", restored);
      channel?.removeEventListener("message", message);
    };
  }, []);

  async function run(save: boolean) {
    if (active.current || (save && (writesBlocked || locked || !context?.canSave || !selection || !validation?.valid))) return;
    const controller = new AbortController();
    active.current = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(36_000)]);
    setPending(save ? "save" : "load");
    setMessage(undefined);
    const selectionInput = { package: "SOUNDWAVE", orderId, ringId, versionId, revision: context?.revision, ...selection };
    const query = new URLSearchParams({ order: orderId, ring: ringId, version: versionId, package: "SOUNDWAVE" });
    const request = (method: "GET" | "POST" | "PUT", body?: object) => fetch(method === "GET" ? `${endpoint}?${query}` : endpoint, {
      method, signal, cache: "no-store", credentials: "same-origin", redirect: "error",
      ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    let sent = false;
    function failure(response: Response, payload: unknown) {
      const problem = errorSchema.safeParse(payload).data;
      const retryable = ["RING_WAVECODE_RENDER_LIMIT_REACHED", "PROCESSING_WORKER_UNAVAILABLE", "PLACEMENT_INVALID"].includes(problem?.code ?? "");
      if (response.status === 409 && !retryable) {
        setContext((previous) => previous && { ...previous, recording: undefined, preview: undefined });
        setLocked(true);
      } else if ([401, 403, 404].includes(response.status)) {
        setContext(undefined);
        setLocked(true);
      } else if (sent && !retryable) setLocked(true);
      setMessage({ text: problem?.error ?? unavailable, error: true });
    }
    try {
      let response: Response;
      if (save) {
        const input = soundwavePlacementCheckInput.safeParse(selectionInput);
        if (!context || !input.success || input.data.segmentStartMs + 3000 > context.durationMs) {
          setMessage({ text: "Choose a three-second segment within your recording.", error: true });
          return;
        }
        sent = true;
        response = await request("PUT", input.data);
      } else {
        response = await request("GET");
        if (response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") response = await request("GET");
      }
      const payload: unknown = await response.json().catch(() => undefined);
      signal.throwIfAborted();
      if (!response.ok) { failure(response, payload); return; }
      const next = soundwavePlacementCheckViewSchema.parse(payload);
      if (save && (!next.hasPlacement || !selection || next.segmentStartMs !== selection.segmentStartMs || next.waveStyle !== selection.waveStyle)) {
        throw new Error("Unconfirmed engraving");
      }
      setContext(next);
      if (save || !dirty || next.revision !== context?.revision) setSelection({ segmentStartMs: next.segmentStartMs, waveStyle: next.waveStyle });
      setLocked(false);
      if (save) setMessage({ text: "Preview ready. Review this engraving before sending it for approval." });
      return true;
    } catch {
      if (!controller.signal.aborted) {
        if (sent) setLocked(true);
        setMessage({ text: sent ? "We couldn’t verify the save. Check the current engraving before saving again." : unavailable, error: true });
      }
    } finally {
      if (active.current === controller) active.current = null;
      if (!controller.signal.aborted) setPending(undefined);
    }
  }

  const readonly = !context?.canSave || locked || writesBlocked;
  const ar = context?.arVerdict && arLabels[context.arVerdict];
  return <PersonalizationWorkspace backHref={backHref} title="SoundWave engraving" ring={context?.ring} dirty={dirty || pending === "save"}
    >
    {!context || !selection ? <section className="mt-6 grid gap-3" aria-label="SoundWave settings">
    {message && <p role="alert" className="text-sm text-customer-error">{message.text}</p>}
    {pending ? <Skeleton className="h-60 w-full" /> : <Button type="button" variant="customer-secondary" size="customer"
      className="w-fit" onClick={() => void run(false)}>Check settings</Button>}
  </section> : <section className="mt-6 grid min-w-0 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" aria-label="SoundWave engraving settings">
    <SavedEngravingPreview asset={context.preview?.ringItemVersionId === versionId ? context.preview : undefined} dirty={dirty || locked} pending={pending === "save"} />
    <div className="min-w-0 space-y-5 lg:border-l lg:border-customer-border/35 lg:pl-5">
      <PrivateSoundwaveTimeline recording={locked ? undefined : context.recording} durationMs={context.durationMs} startMs={selection.segmentStartMs}
        onDragging={setDragging} showApproximation={dirty || !context.preview} style={selection.waveStyle}
        disabled={Boolean(pending)} onChange={readonly ? undefined : (segmentStartMs) => setSelection({ ...selection, segmentStartMs })} />
      <fieldset className="flex flex-wrap gap-2" disabled={readonly || Boolean(pending)}>
        <legend className="mb-2 text-sm font-medium">Engraving style</legend>
        {(styles ?? Object.entries(labels).map(([code, name]) => ({ code, name }))).map(({ code, name }) => <Button key={code} type="button"
          size="customer" variant="customer-secondary" aria-pressed={code === selection.waveStyle}
          className="aria-pressed:border-ring-primary aria-pressed:bg-ring-accent/15" onClick={() => setSelection({ ...selection, waveStyle: code as Context["waveStyle"] })}>
          {name}
        </Button>)}
      </fieldset>
      {!dirty && !locked && !pending && <div className="grid justify-items-start gap-2 empty:hidden">
        {ar && <p className={`rounded-full px-3 py-1 text-sm ${ar[1]}`} role="status">{ar[0]}</p>}
        <EngravingArAdvice suggestion={context.arAdvice} />
      </div>}
      {message && <p role={message.error ? "alert" : "status"} className={message.error ? "text-sm text-customer-error" : "text-sm"}>{message.text}</p>}
      {validation?.message && !dragging && <p role="alert" className="text-sm text-customer-error">{validation.message}</p>}
      <div className="flex flex-wrap gap-2">
        {context.canSave && <Button type="button" variant="customer-primary" size="customer" pending={pending === "save"}
          pendingLabel="Generating engraving…" disabled={readonly || dragging || !validation?.valid || pending === "load" || (!dirty && context.hasPlacement)} onClick={() => void run(true)}>Try on ring</Button>}
        <Button type="button" variant="customer-tertiary" size="customer" disabled={Boolean(pending)} onClick={() => void run(false)}>
          {locked ? "Check saved engraving" : "Refresh recording"}
        </Button>
        {context.hasPlacement && !locked && !pending && (dirty
          ? <Button type="button" variant="customer-tertiary" size="customer" onClick={() => {
            setSelection({ segmentStartMs: context.segmentStartMs, waveStyle: context.waveStyle });
            setMessage(undefined);
          }}>Use saved engraving</Button>
          : <StorefrontLink className="inline-flex min-h-11 items-center px-2 text-sm font-medium underline underline-offset-4"
            href={`${backHref}#engraving-review`}>Review saved engraving</StorefrontLink>)}
      </div>
    </div>
  </section>}
  </PersonalizationWorkspace>;
}
