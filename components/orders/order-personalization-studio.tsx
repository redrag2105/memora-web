"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, RotateCcw } from "lucide-react";
import { resolveEngravingSource, type RingDesign } from "@/components/shop-3d/ring-studio-config";
import { DesignerStage } from "@/components/shop/designer/designer-stage";
import { RING_MOTION_DEFAULT } from "@/components/shop/designer/constants";
import {
  buildStudioGemstoneOptions,
  buildStudioMaterialOptions,
  defaultCatalogRingDesign,
  designToCatalogStudioConfig,
} from "@/lib/catalog/studio-options";
import { getPrototypeProduct } from "@/lib/prototype/catalog";
import { FINGERPRINT_TRANSFORM_RANGES } from "@/lib/prototype/personalized-order";
import { loadPrototypeDraftForOrder } from "@/lib/prototype/design-draft";
import {
  loadPrototypeOrderById,
  changePrototypeOrderRecord,
  updatePersonalizedPrototypeOrder,
  type PrototypeOrderRecord,
} from "@/lib/prototype/orders";
import {
  canDesignRing, FIXED_SOUNDWAVE_TRANSFORM, isPersonalizedOrderItem, SOUNDWAVE_SEGMENT_MS, withSubmittedRingDesign,
} from "@/lib/prototype/personalization-flow";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export function OrderPersonalizationStudio({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [order, setOrder] = useState<PrototypeOrderRecord | null>(null);
  const [activeItemId, setActiveItemId] = useState("");
  const [designs, setDesigns] = useState<Record<string, RingDesign>>({});
  const [loaded, setLoaded] = useState(false);
  const [submittedRing, setSubmittedRing] = useState<number>();
  const [submitError, setSubmitError] = useState<string>();
  const [segmentStarts, setSegmentStarts] = useState<Record<string, number>>({});
  const motionRef = useRef({ ...RING_MOTION_DEFAULT });
  const washRef = useRef<HTMLDivElement>(null);
  const handStageRef = useRef<HTMLDivElement>(null);
  const handImageRef = useRef<HTMLImageElement>(null);
  const lightSweepRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const storedOrder = loadPrototypeOrderById(orderId);
      if (!storedOrder) {
        setLoaded(true);
        return;
      }
      const snapshot = loadPrototypeDraftForOrder(orderId);
      const nextDesigns = Object.fromEntries(
        storedOrder.items.map((item) => {
          const product = getPrototypeProduct(item.productId)!;
          const materials = buildStudioMaterialOptions(
            product.availableMaterials,
          );
          const gemstones = buildStudioGemstoneOptions(
            product.availableGemstones,
          );
          const storedDesign = snapshot?.items.find(
            (snapshotItem) => snapshotItem.id === item.id,
          )?.design;
          const fallback = defaultCatalogRingDesign(product.id, {
            materials,
            gemstones,
            baseMaterialId: product.baseMaterialId,
          });
          return [
            item.id,
            {
              ...(storedDesign ?? fallback),
              productId: item.productId,
              size: item.size as RingDesign["size"],
              package:
                item.personalization === "SoundWave"
                  ? "soundwave"
                  : isPersonalizedOrderItem(item) ? "fingerprint" : "none",
              ...(item.personalization === "SoundWave"
                ? { placement: fallback.placement, transform: { ...FIXED_SOUNDWAVE_TRANSFORM } }
                : { transform: { ...item.transform } }),
            } satisfies RingDesign,
          ];
        }),
      );
      setOrder(storedOrder);
      setDesigns(nextDesigns);
      const requestedRing = new URLSearchParams(window.location.search).get("ring");
      const availableRings = storedOrder.items.filter((item) => canDesignRing(storedOrder, item));
      setActiveItemId((requestedRing
        ? availableRings.find((item) => item.id === requestedRing)
        : availableRings[0])?.id ?? "");
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  const activeItem = order?.items.find((item) => item.id === activeItemId);
  const ringReview = order?.personalized?.rings.find(({ id }) => id === activeItemId);
  const wave = order?.sources.find((source) => source.type === "soundwave" && source.ringItemIds.includes(activeItemId))?.soundWave;
  const segmentStart = segmentStarts[activeItemId] ?? ringReview?.current.soundWaveStartMs ?? wave?.startMsByRing[activeItemId];
  const design = activeItemId ? designs[activeItemId] : undefined;
  const studioConfig = useMemo(() => {
    if (!design) return null;
    const product = getPrototypeProduct(design.productId);
    return designToCatalogStudioConfig(
      design,
      buildStudioMaterialOptions(product?.availableMaterials),
      buildStudioGemstoneOptions(product?.availableGemstones),
      product?.model3dUrl,
    );
  }, [design]);

  const patchTransform = (partial: Partial<RingDesign["transform"]>) => {
    if (!activeItemId) return;
    setDesigns((current) => ({
      ...current,
      [activeItemId]: {
        ...current[activeItemId],
        transform: { ...current[activeItemId].transform, ...partial },
      },
    }));
  };

  const submitCurrentRing = async () => {
    if (!order || !design || !activeItem) return;
    setSubmitError(undefined);
    let next: PrototypeOrderRecord;
    try {
      if (ringReview) {
        next = await updatePersonalizedPrototypeOrder(order.id, {
          type: "submit-design", ringId: activeItem.id, version: ringReview.current.version,
          transform: design.transform, soundWaveStartMs: segmentStart,
        });
      } else {
        next = await changePrototypeOrderRecord(order.id, (current) => withSubmittedRingDesign(current, activeItem.id, design.transform));
      }
    } catch (problem) {
      setSubmitError(problem instanceof Error ? problem.message : "Your design couldn’t be saved. Try again.");
      return;
    }
    setOrder(next);
    const nextItem = next.items.find((item) => canDesignRing(next, item));
    if (!nextItem) router.replace(next.personalized ? `/orders/${encodeURIComponent(next.id)}` : "/order-status");
    else {
      setSubmittedRing(order.items.findIndex((item) => item.id === activeItem.id) + 1);
      setActiveItemId(nextItem.id);
    }
  };

  if (!loaded) {
    return <main className="min-h-dvh bg-[#f7f1e8]" />;
  }

  if (!order || !design || !activeItem || !studioConfig || !canDesignRing(order, activeItem)) {
    return (
      <main className="grid min-h-dvh place-items-center bg-[#f7f1e8] px-6 text-center text-ring-primary">
        <div>
          <h1 className="font-serif text-4xl">Personalization unavailable</h1>
          <p className="mt-3 text-sm text-shop-muted">Check your Orders for rings ready to personalize.</p>
          <Link
            href="/order-status"
            className={cn(tw.btnPrimary, "mt-7 inline-flex px-6 py-3")}
          >
            Back to Orders
          </Link>
        </div>
      </main>
    );
  }

  const activeIndex = order.items.findIndex(
    (item) => item.id === activeItem.id,
  );
  const isSoundWave = design.package === "soundwave";
  const feedback = ringReview?.previous.at(-1)?.review?.reason;
  const lastSegmentStart = wave ? wave.durationMs - SOUNDWAVE_SEGMENT_MS : 0;

  return (
    <main className="relative isolate h-dvh overflow-hidden bg-[#f7f1e8] text-ring-primary">
      <DesignerStage
        studioConfig={studioConfig}
        motionRef={motionRef}
        washRef={washRef}
        handStageRef={handStageRef}
        handImageRef={handImageRef}
        lightSweepRef={lightSweepRef}
        lockedSurface={resolveEngravingSource(design) ?? undefined}
      />

      <header className="absolute inset-x-0 top-0 z-30 flex flex-wrap items-start justify-between gap-4 p-5 sm:p-7">
        <div className="min-w-0 wrap-anywhere">
          <Link
            href={order.personalized ? `/orders/${encodeURIComponent(order.id)}` : "/order-status"}
            className="inline-flex items-center gap-2 text-[10px] tracking-[0.2em] text-shop-muted uppercase hover:text-ring-primary"
          >
            <ArrowLeft size={14} /> {order.personalized ? "Order details" : "Orders"}
          </Link>
          <p className={cn(tw.label, "mt-5 text-ring-accent")}>
            Personalization Studio
          </p>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl">
            {activeItem.name}
          </h1>
          <p className="mt-1 text-sm text-shop-muted">
            {activeItem.personalization} · Ring {activeIndex + 1}{ringReview ? ` · Design v${ringReview.current.version}` : ""}
          </p>
        </div>
        {order.items.length === 2 ? (
          <div className="flex flex-wrap rounded-full border border-ring-primary/10 bg-white/65 p-1 backdrop-blur-xl">
            {order.items.map((item, index) => (
              <button
                key={item.id}
                type="button"
                disabled={!canDesignRing(order, item)}
                aria-pressed={item.id === activeItem.id}
                aria-label={`Ring ${index + 1}${item.personalizationConfirmed ? ", design submitted" : !canDesignRing(order, item) ? ", waiting for personalization" : ""}`}
                onClick={() => setActiveItemId(item.id)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs transition-colors disabled:cursor-default disabled:opacity-60",
                  item.id === activeItem.id
                    ? "bg-ring-primary text-white"
                    : "text-shop-muted hover:text-ring-primary",
                )}
              >
                {item.personalizationConfirmed ? <Check size={12} /> : null}
                Ring {index + 1}
              </button>
            ))}
          </div>
        ) : null}
      </header>

      <section className="absolute inset-x-3 bottom-3 z-30 mx-auto max-h-[55dvh] max-w-4xl overflow-y-auto overscroll-contain rounded-[1.5rem] border border-ring-primary/10 bg-[#fffdf9]/92 p-5 shadow-[0_22px_70px_rgba(10,21,25,0.14)] backdrop-blur-2xl sm:inset-x-6 sm:bottom-6 sm:p-6">
        {submittedRing && <p role="status" className="mb-3 text-xs text-shop-muted">Ring {submittedRing} design submitted for approval.</p>}
        {submitError && <p role="alert" className="mb-3 text-sm text-red-800">{submitError}</p>}
        {feedback && <div className="mb-4 space-y-1 rounded-xl bg-ring-background p-3 text-sm wrap-anywhere">
          <p className="font-medium">Atelier feedback</p><p className="text-shop-muted">{feedback}</p>
        </div>}
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end">
          {isSoundWave ? (
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm font-medium">{segmentStart === undefined ? "SoundWave engraving" :
                `Selected segment · ${(segmentStart / 1000).toFixed(3)}–${((segmentStart + SOUNDWAVE_SEGMENT_MS) / 1000).toFixed(3)} s`}</p>
              {feedback && segmentStart !== undefined && lastSegmentStart > 0 && (
                <label className="block py-2 text-xs font-medium">
                  Revised segment start
                  <input type="range" className="mt-2 w-full accent-ring-primary" min={0} max={lastSegmentStart} value={segmentStart}
                    aria-valuetext={`${(segmentStart / 1000).toFixed(3)} seconds`}
                    onChange={(event) => {
                      const value = Number(event.currentTarget.value);
                      setSegmentStarts((current) => ({ ...current, [activeItem.id]: value }));
                    }} />
                </label>
              )}
              <p className="text-xs leading-relaxed text-shop-muted">Placement follows the ring template. The 3D view uses sample SoundWave artwork.{feedback && " Audio playback is available when first choosing the recording."}</p>
            </div>
          ) : <div className="grid min-w-0 flex-1 gap-4 sm:grid-cols-3">
            <TransformControl
              label="Position"
              value={design.transform.orbit}
              {...FINGERPRINT_TRANSFORM_RANGES.orbit}
              onChange={(orbit) => patchTransform({ orbit })}
            />
            <TransformControl
              label="Scale"
              value={design.transform.scale}
              {...FINGERPRINT_TRANSFORM_RANGES.scale}
              onChange={(scale) => patchTransform({ scale })}
            />
            <TransformControl
              label="Rotation"
              value={design.transform.rotate}
              {...FINGERPRINT_TRANSFORM_RANGES.rotate}
              onChange={(rotate) => patchTransform({ rotate })}
            />
          </div>}
          <div className="flex flex-wrap gap-2 lg:shrink-0">
            {!isSoundWave && <button
              type="button"
              onClick={() =>
                patchTransform({ orbit: 0.15, scale: 1, rotate: 0 })
              }
              aria-label="Reset placement"
              className="grid size-12 cursor-pointer place-items-center rounded-full border border-ring-primary/12 hover:border-ring-accent"
            >
              <RotateCcw size={15} />
            </button>}
            <button
              type="button"
              onClick={submitCurrentRing}
              className={cn(
                tw.btnPrimary,
                "inline-flex items-center justify-center gap-2 px-6 py-3.5",
              )}
            >
              {feedback ? `Submit design v${ringReview?.current.version}` : "Submit design"}
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
        {!isSoundWave && <p className="mt-4 text-center text-[11px] text-shop-muted">
          Placement is limited to the engraving surface defined by this Ring
          Template.
        </p>}
      </section>
    </main>
  );
}

function TransformControl({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <label>
      <span className="flex items-center justify-between text-xs">
        <span className="text-shop-muted">{label}</span>
        <span className="font-mono text-[11px]">{value.toFixed(2)}</span>
      </span>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-2 w-full accent-[var(--color-ring-accent)]"
      />
    </label>
  );
}
