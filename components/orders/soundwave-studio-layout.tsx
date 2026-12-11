"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { StudioConfiguration, studioGrid, studioWorkspace } from "@/components/shop/designer/editorial/studio-layout";
import { StudioProgress } from "@/components/shop/designer/editorial/studio-navigation";
import { StudioProductStage } from "@/components/shop/designer/editorial/studio-product-stage";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { accountClient } from "@/lib/account-client";
import { soundwaveStudioRing } from "@/lib/account-soundwave";
import { studioRingSchema } from "@/lib/catalog/studio-retail";
import type { z } from "zod";
import type { StudioEngravingPreview } from "@/lib/catalog/studio-engraving";
import { PersonalizationWorkspace } from "./personalization-workspace";
import type { SoundwaveStageArtwork } from "./use-soundwave-studio-artwork";

const steps = [
  { id: "recording", label: "Recording", guide: "Upload an audio file or record a new one. Listen to it here before uploading." },
  { id: "processing", label: "Processing", guide: "We’re preparing your full recording. The engraving controls will open here when it’s ready." },
  { id: "engraving", label: "Engraving", guide: "Pick a style, listen to your three seconds, then preview the finished artwork on your ring." },
  { id: "review", label: "Review", guide: "Check the saved engraving and send this ring to Memora for review." },
] as const;

export type SoundwaveStudioStep = typeof steps[number]["id"];
type Ring = z.output<typeof soundwaveStudioRing>;

function SoundwaveStudioGrid({ step, ringId, saved, stage, children, onRecording, onReview, onEngraving }: {
  step: SoundwaveStudioStep; ringId: string; saved?: boolean; stage: ReactNode; children: ReactNode;
  onRecording?: () => void; onReview?: () => void; onEngraving?: () => void;
}) {
  const index = steps.findIndex(({ id }) => id === step);
  const current = steps[index];
  return <div className={`flex-1 ${studioGrid} ${studioWorkspace}`}>
    <StudioProgress current={step} steps={steps} onSelect={(id) => {
      if (id === "recording") onRecording?.();
      if (id === "engraving") onEngraving?.();
      if (id === "review") onReview?.();
    }} disabled={(id) => id === "review" ? !onReview : id === "recording" ? !onRecording : id === "engraving" ? !onEngraving : true} values={{
      recording: index > 0 ? "Recording uploaded" : "Choose or record audio",
      processing: index > 1 ? "Audio ready" : index === 1 ? "Preparing your audio" : "Opens after upload",
      engraving: saved ? "Preview ready to review" : "Choose a three-second passage",
      review: "Saved engraving and submission",
    }} />
    {stage}
    <StudioConfiguration step={{ index, total: steps.length, label: current.label, guide: current.guide }} ringId={ringId}>
      {children}
    </StudioConfiguration>
  </div>;
}

function useOrderRing(orderId: string, ringId: string, version: string | undefined, attempt: number, fingerprint?: boolean) {
  const query = new URLSearchParams({ order: orderId, ring: ringId, part: "ring", ...(version && { version }),
    ...(fingerprint && { kind: "FINGERPRINT" }) }).toString();
  const key = `${query}/${attempt}`;
  const [result, setResult] = useState<{ key: string; ring?: Ring; unavailable?: boolean }>();
  const current = result?.key === key ? result : undefined;
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(22_000)]);
    const read = () => fetch(`/api/account/orders/soundwave?${query}`, {
      credentials: "same-origin", cache: "no-store", redirect: "error", signal,
    });
    void (async () => {
      try {
        let response = await read();
        if (response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") response = await read();
        if (!response.ok) {
          if (!controller.signal.aborted) setResult({ key, unavailable: response.status === 404 });
          return;
        }
        const ring = soundwaveStudioRing.parse(await response.json());
        if (version && ring.versionId !== version) throw new Error("Different ring version");
        if (!controller.signal.aborted) setResult({ key, ring });
      } catch { if (!controller.signal.aborted) setResult({ key }); }
    })();
    return () => controller.abort();
  }, [key, query, version]);
  return { ring: current?.ring, loading: !current, canRetry: Boolean(current && !current.ring && !current.unavailable) };
}

export function PersonalizationRingStage({ orderId, ringId, version, expectedVersion, revision, engraving, engravingLabel, fingerprint }: {
  orderId: string; ringId: string; version?: string; expectedVersion?: string; revision: number;
  engraving?: StudioEngravingPreview; engravingLabel?: string; fingerprint?: boolean;
}) {
  const [retryRing, setRetryRing] = useState(0);
  const orderRing = useOrderRing(orderId, ringId, version, revision + retryRing, fingerprint);
  const mismatch = orderRing.ring && expectedVersion && orderRing.ring.versionId !== expectedVersion;
  const selection = mismatch ? undefined : orderRing.ring;
  const catalog = useCatalogRequest(selection && `/api/catalog/studio?ring=${selection.templateId}`);
  const model = useMemo(() => {
    const ring = studioRingSchema.safeParse(catalog.data).data;
    return selection && ring?.templateId === selection.templateId && ring.templateCode === selection.templateCode ? ring : undefined;
  }, [catalog.data, selection]);
  const gemstones = useMemo(() => model && selection?.gemstones.map((stone) => {
    const options = stone.certified ? model.certifiedOptions : model.standardStones;
    const appearance = options?.find(({ variantId, optionId, slotNumber }) => variantId === selection.variantId &&
      optionId === stone.optionId && slotNumber === stone.slotNumber);
    const { shape, color, dimensionLengthMm, dimensionWidthMm } = appearance ?? {};
    return { name: stone.name, slotNumber: stone.slotNumber, shape, color, dimensionLengthMm, dimensionWidthMm };
  }), [model, selection]);
  const title = selection?.name ?? "Your ring";
  const loading = orderRing.loading || catalog.loading;
  return <div className="relative flex min-h-0 min-w-0 flex-col [&>figure]:flex-1">
    <StudioProductStage ringId={ringId} ring={model} name={title} material={selection?.material} saved={Boolean(selection)}
      gemstones={gemstones} engraving={engraving} engravingLabel={engravingLabel} loading={loading} clearMissingArtwork />
    {!loading && !model && (mismatch || orderRing.canRetry || catalog.error) && <div className="absolute inset-x-0 top-1/3 flex justify-center">
      <Button type="button" variant="customer-secondary" size="customer"
        onClick={() => mismatch || orderRing.canRetry ? setRetryRing((value) => value + 1) : catalog.refresh()}>Retry ring preview</Button>
    </div>}
  </div>;
}

export function SoundwaveStudioLayout({ orderId, ringId, version, expectedVersion, revision, backHref, ringLabel, step, dirty, artwork, onSave, onRecording, onEngraving, onReview, ringNavigation, children }: {
  orderId: string; ringId: string; version?: string; revision: number; backHref: string; ringLabel?: string;
  step: SoundwaveStudioStep; dirty: boolean; artwork?: SoundwaveStageArtwork; children: ReactNode;
  expectedVersion?: string; onSave?: () => Promise<boolean>; onRecording?: () => void; onEngraving?: () => void; onReview?: () => void;
  ringNavigation?: (select: (proceed: () => void) => void) => ReactNode;
}) {
  return <PersonalizationWorkspace studio title="SoundWave Studio" backHref={backHref} dirty={dirty} onSave={onSave} ringNavigation={ringNavigation} ringLabel={ringLabel}>
    <SoundwaveStudioGrid step={step} ringId={ringId} saved={artwork?.label === "Saved engraving"} {...{ onRecording, onReview, onEngraving }} stage={
      <PersonalizationRingStage {...{ orderId, ringId, version, expectedVersion, revision }} engraving={artwork?.preview} engravingLabel={artwork?.label} />
    }>
      {children}
    </SoundwaveStudioGrid>
  </PersonalizationWorkspace>;
}

export function SoundwaveStudioLoading({ ringId, backHref, engraving }: { ringId: string; backHref: string; engraving?: boolean }) {
  return <PersonalizationWorkspace studio title="SoundWave Studio" backHref={backHref}>
    <SoundwaveStudioGrid step={engraving ? "engraving" : "recording"} ringId={ringId}
      stage={<StudioProductStage ringId={ringId} name="Your ring" saved loading sectionHeading />}>
      {engraving ? <SoundwaveEngravingLoading /> : <SoundwaveStudioControlsLoading />}
    </SoundwaveStudioGrid>
  </PersonalizationWorkspace>;
}

export function SoundwaveEngravingLoading() {
  return <div role="status" className="grid gap-5">
    <span className="sr-only">Opening engraving controls…</span>
    <div>
      <p className="text-sm font-semibold">Engraving style</p>
      <div className="flex h-11 items-center gap-4 border-b border-ring-primary/20">
        <Skeleton className="h-3.5 w-10" /><Skeleton className="h-3.5 w-12" /><Skeleton className="h-3.5 w-24" />
      </div>
    </div>
    <div className="grid gap-2.5">
      <div className="flex justify-between text-sm"><span className="font-medium">Three-second cut</span><Skeleton className="h-4 w-28" /></div>
      <Skeleton className="h-28 rounded-none" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-11 w-36 rounded-full" />
    </div>
    <div className="border-t border-ring-primary/15 pt-4"><Skeleton className="block h-11 w-32" /></div>
  </div>;
}

export function SoundwaveStudioControlsLoading() {
  return <div role="status" className="grid gap-3">
    <span className="sr-only">Opening SoundWave Studio…</span>
    <div className="grid grid-cols-2 gap-2"><Skeleton className="h-12 rounded-md" /><Skeleton className="h-12 rounded-md" /></div>
    <Skeleton className="h-11 w-44 rounded-md" />
    <Skeleton className="h-3 w-52 max-w-full rounded-full" />
  </div>;
}
