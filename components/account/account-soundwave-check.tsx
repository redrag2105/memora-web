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
const errorSchema = z.object({ error: z.string().max(300) });
const labels = { CLASSIC: "Classic", HAIRLINE: "Hairline", OSCILLOSCOPE: "Oscilloscope" };

export function AccountSoundwaveCheck({ orderId, ringId, versionId, backHref }: {
  orderId: string; ringId: string; versionId: string; backHref: string;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [context, setContext] = useState<Context>();
  const [selection, setSelection] = useState<Selection>();
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const [pending, setPending] = useState<"load" | "save" | undefined>("load");
  const [locked, setLocked] = useState(false);
  const active = useRef<AbortController>(null);
  const stylesResponse = useCatalogRequest("/api/engraving-examples/soundwave?view=styles");
  const styles = parseStudioEngravingStyles("soundwave", stylesResponse.data)?.options;
  const dirty = Boolean(context && selection && (selection.segmentStartMs !== context.segmentStartMs || selection.waveStyle !== context.waveStyle));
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
    if (active.current || (save && (writesBlocked || locked || !context?.canSave || !selection))) return;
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
      if (response.status === 409) {
        setContext((previous) => previous && { ...previous, recording: undefined, preview: undefined });
        setLocked(true);
      } else if ([401, 403, 404].includes(response.status)) {
        setContext(undefined);
        setLocked(true);
      } else if (sent) setLocked(true);
      setMessage({ text: errorSchema.safeParse(payload).data?.error ?? unavailable, error: true });
    }
    try {
      let response: Response;
      if (save) {
        const input = soundwavePlacementCheckInput.safeParse(selectionInput);
        if (!context || !input.success || input.data.segmentStartMs + 3000 > context.durationMs) {
          setMessage({ text: "Choose a three-second segment within your recording.", error: true });
          return;
        }
        response = await request("POST", input.data);
        const checked: unknown = await response.json().catch(() => undefined);
        signal.throwIfAborted();
        if (!response.ok) { failure(response, checked); return; }
        const result = placementCheckResultSchema.parse(checked);
        if (!result.valid) { setMessage({ text: result.violations.join(" "), error: true }); return; }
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
      if (save) setMessage({ text: "Engraving saved." });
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
  return <PersonalizationWorkspace backHref={backHref} title="SoundWave engraving" ring={context?.ring} dirty={dirty || pending === "save"}
    onSave={dirty && !readonly && !pending ? async () => Boolean(await run(true)) : undefined}>
    {!context || !selection ? <section className="mt-6 grid gap-3" aria-label="SoundWave settings">
    {message && <p role="alert" className="text-sm text-customer-error">{message.text}</p>}
    {pending ? <Skeleton className="h-60 w-full" /> : <Button type="button" variant="customer-secondary" size="customer"
      className="w-fit" onClick={() => void run(false)}>Check settings</Button>}
  </section> : <section className="mt-6 grid min-w-0 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" aria-label="SoundWave engraving settings">
    <SavedEngravingPreview asset={context.preview?.ringItemVersionId === versionId ? context.preview : undefined} dirty={dirty || locked} pending={pending === "save"} />
    <div className="min-w-0 space-y-5 lg:border-l lg:border-customer-border/35 lg:pl-5">
      <PrivateSoundwaveTimeline recording={locked ? undefined : context.recording} durationMs={context.durationMs} startMs={selection.segmentStartMs}
        disabled={Boolean(pending)} onChange={readonly ? undefined : (segmentStartMs) => setSelection({ ...selection, segmentStartMs })} />
      <fieldset className="flex flex-wrap gap-2" disabled={readonly || Boolean(pending)}>
        <legend className="mb-2 text-sm font-medium">Engraving style</legend>
        {(styles ?? Object.entries(labels).map(([code, name]) => ({ code, name }))).map(({ code, name }) => <Button key={code} type="button"
          size="customer" variant="customer-secondary" aria-pressed={code === selection.waveStyle}
          className="aria-pressed:border-ring-primary aria-pressed:bg-ring-accent/15" onClick={() => setSelection({ ...selection, waveStyle: code as Context["waveStyle"] })}>
          {name}
        </Button>)}
      </fieldset>
      {!dirty && !locked && !pending && <EngravingArAdvice suggestion={context.arAdvice} />}
      {message && <p role={message.error ? "alert" : "status"} className={message.error ? "text-sm text-customer-error" : "text-sm"}>{message.text}</p>}
      <div className="flex flex-wrap gap-2">
        {context.canSave && <Button type="button" variant="customer-primary" size="customer" pending={pending === "save"}
          pendingLabel="Saving engraving…" disabled={readonly || pending === "load" || (!dirty && context.hasPlacement)} onClick={() => void run(true)}>Save engraving</Button>}
        <Button type="button" variant="customer-tertiary" size="customer" disabled={Boolean(pending)} onClick={() => void run(false)}>
          {locked ? "Check saved engraving" : "Refresh recording"}
        </Button>
        {context.hasPlacement && !dirty && !locked && !pending && <StorefrontLink className="inline-flex min-h-11 items-center px-2 text-sm font-medium underline underline-offset-4"
          href={`${backHref}#engraving-review`}>Review saved engraving</StorefrontLink>}
      </div>
    </div>
  </section>}
  </PersonalizationWorkspace>;
}
