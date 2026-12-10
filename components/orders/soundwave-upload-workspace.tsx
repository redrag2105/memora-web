"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { AccountSoundwaveUpload } from "@/components/account/account-soundwave-upload";
import { AccountSourceProcessing } from "@/components/account/account-source-processing";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { soundwaveUploadScopeSchema } from "@/lib/account-soundwave";
import { PersonalizationWorkspace } from "./personalization-workspace";

const ringSchema = soundwaveUploadScopeSchema.shape.rings.element.extend({ versionId: z.uuid() });
const scopeSchema = soundwaveUploadScopeSchema.extend({ rings: z.array(ringSchema).min(1).max(2), hasSource: z.literal(true).optional() });

export function SoundwaveUploadWorkspace({ orderId, ringId, backHref }: { orderId: string; ringId: string; backHref: string }) {
  const [scope, setScope] = useState<z.output<typeof scopeSchema>>();
  const [problem, setProblem] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [uploaded, setUploaded] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]);
    const query = new URLSearchParams({ order: orderId, ring: ringId });
    const request = () => fetch(`/api/account/orders/soundwave?${query}`, { signal, credentials: "same-origin", cache: "no-store", redirect: "error" });
    void (async () => {
      try {
        let response = await request();
        if (response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") response = await request();
        signal.throwIfAborted();
        if (!response.ok) {
          setProblem(response.status === 401 ? "Sign in to add audio to your order."
            : response.status === 409 ? "This ring is not ready for another recording. Check your order for its next step."
              : "Audio Studio is temporarily unavailable.");
          return;
        }
        const next = scopeSchema.parse(await response.json());
        signal.throwIfAborted();
        if (!next.rings.some(({ id }) => id === ringId)) throw new Error("Unexpected ring");
        setScope(next);
      } catch { if (!controller.signal.aborted) setProblem("Audio Studio is temporarily unavailable."); }
    })();
    return () => controller.abort();
  }, [attempt, orderId, ringId]);

  const reload = useCallback(() => {
    setProblem("");
    setScope(undefined);
    setDirty(false);
    setUploaded(false);
    setAttempt((current) => current + 1);
  }, []);

  useEffect(() => {
    const channel = getAccountSessionChannel();
    const onMessage = (event: MessageEvent<unknown>) => { if (event.data === accountSessionChanged) reload(); };
    const onRestore = (event: PageTransitionEvent) => { if (event.persisted) reload(); };
    window.addEventListener(accountSessionChanged, reload);
    window.addEventListener("pageshow", onRestore);
    channel?.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener(accountSessionChanged, reload);
      window.removeEventListener("pageshow", onRestore);
      channel?.removeEventListener("message", onMessage);
    };
  }, [reload]);

  const ringLabel = scope?.rings.map(({ itemNo }) => `Ring ${String(itemNo).padStart(2, "0")}`).join(" · ");
  const ring = scope?.rings.find(({ id }) => id === ringId);
  const readyHref = ring && `/orders/${orderId}/personalize?${new URLSearchParams({ ring: ring.id, version: ring.versionId, editor: "soundwave", return: backHref })}`;
  return <PersonalizationWorkspace backHref={backHref} title="A sound to remember."
    description="Upload or record your full audio. Once it’s ready, choose the three seconds you want to engrave." ringLabel={ringLabel} dirty={dirty}>
    <div className="mt-6 max-w-2xl border-t border-customer-border/45 pt-5">
      {problem ? <div className="space-y-3 text-sm"><p role="alert">{problem}</p>
        <Button type="button" variant="customer-secondary" size="customer" onClick={reload}>Check again</Button>
      </div> : !scope ? <div role="status" className="grid gap-3"><span className="sr-only">Opening Audio Studio…</span>
        <Skeleton className="h-12 w-full" /><Skeleton className="h-10 w-40" />
      </div> : (uploaded || scope.hasSource) && ring ? <AccountSourceProcessing orderId={orderId} ringId={ring.id} versionId={ring.versionId} automatic
        readyHref={readyHref} buttonClass={buttonVariants({ variant: "customer-primary", size: "customer" })} />
        : <AccountSoundwaveUpload orderId={orderId} scope={scope} refresh={reload} onDirty={setDirty} onAccepted={() => setUploaded(true)} />}
    </div>
  </PersonalizationWorkspace>;
}
