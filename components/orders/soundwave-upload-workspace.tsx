"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { AccountSoundwaveUpload } from "@/components/account/account-soundwave-upload";
import { AccountSoundwaveCheck } from "@/components/account/account-soundwave-check";
import { AccountSourceProcessing } from "@/components/account/account-source-processing";
import { Button, buttonVariants } from "@/components/ui/button";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { soundwaveUploadScopeSchema } from "@/lib/account-soundwave";
import { ringFolioReturn } from "@/lib/orders/order-return";
import { SoundwaveStudioControlsLoading, SoundwaveStudioLayout } from "./soundwave-studio-layout";
import type { SoundwaveStageArtwork } from "./use-soundwave-studio-artwork";

const ringSchema = soundwaveUploadScopeSchema.shape.rings.element.extend({ versionId: z.uuid() });
const scopeSchema = soundwaveUploadScopeSchema.extend({ rings: z.array(ringSchema).min(1).max(2), hasSource: z.literal(true).optional() });

export function SoundwaveUploadWorkspace({ orderId, ringId, backHref, versionId }: {
  orderId: string; ringId: string; backHref: string; versionId?: string;
}) {
  const [scope, setScope] = useState<z.output<typeof scopeSchema>>();
  const [problem, setProblem] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [uploaded, setUploaded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [artwork, setArtwork] = useState<SoundwaveStageArtwork>();
  const [canSave, setCanSave] = useState(false);
  const editor = useRef<{ save: () => Promise<boolean> }>(null);

  useEffect(() => {
    if (versionId) return;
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
  }, [attempt, orderId, ringId, versionId]);

  const reload = useCallback(() => {
    setProblem("");
    setScope(undefined);
    setDirty(false);
    setUploaded(false);
    setEditing(false);
    setArtwork(undefined);
    setCanSave(false);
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
  const engravingVersion = versionId ?? (editing ? ring?.versionId : undefined);
  const hasRecording = Boolean(uploaded || scope?.hasSource);
  const folio = ringFolioReturn(backHref, orderId, ringId);
  return <SoundwaveStudioLayout orderId={orderId} ringId={ringId} version={versionId} revision={attempt} backHref={backHref}
    onSave={canSave ? async () => Boolean(await editor.current?.save()) : undefined}
    expectedVersion={ring?.versionId}
    ringLabel={ringLabel} dirty={dirty} artwork={artwork} step={engravingVersion ? "engraving" : hasRecording ? "processing" : "recording"}>
    {engravingVersion ? <AccountSoundwaveCheck key={`${ringId}/${engravingVersion}/${attempt}`} orderId={orderId} ringId={ringId}
      versionId={engravingVersion} backHref={folio} onStudioDirty={setDirty} onArtwork={setArtwork} saveRef={editor} onCanSave={setCanSave} />
      : problem ? <div className="space-y-3 text-sm"><p role="alert" className="text-customer-error">{problem}</p>
        <Button type="button" variant="customer-secondary" size="customer" onClick={reload}>Try again</Button>
      </div> : !scope ? <SoundwaveStudioControlsLoading />
      : hasRecording && ring ? <AccountSourceProcessing orderId={orderId} ringId={ring.id} versionId={ring.versionId} automatic
        recoveryHref={`${folio}#ring-personalization`}
        onOpenStudio={() => setEditing(true)} buttonClass={buttonVariants({ variant: "customer-primary", size: "customer" })} />
      : <AccountSoundwaveUpload orderId={orderId} scope={scope} refresh={reload} onDirty={setDirty} onAccepted={() => setUploaded(true)} />}
  </SoundwaveStudioLayout>;
}
