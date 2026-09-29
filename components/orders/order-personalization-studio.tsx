"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, RotateCcw } from "lucide-react";
import type { RingDesign } from "@/components/shop-3d/ring-studio-config";
import { DesignerStage } from "@/components/shop/designer/designer-stage";
import { RING_MOTION_DEFAULT } from "@/components/shop/designer/constants";
import {
  buildStudioGemstoneOptions,
  buildStudioMaterialOptions,
  defaultCatalogRingDesign,
  designToCatalogStudioConfig,
} from "@/lib/catalog/studio-options";
import { getPrototypeProduct } from "@/lib/prototype/catalog";
import { loadPrototypeDraftForOrder } from "@/lib/prototype/design-draft";
import {
  loadPrototypeOrderById,
  savePrototypeOrderRecord,
  withPrototypeRingPersonalization,
  type PrototypeOrderRecord,
} from "@/lib/prototype/orders";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

export function OrderPersonalizationStudio({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [order, setOrder] = useState<PrototypeOrderRecord | null>(null);
  const [activeItemId, setActiveItemId] = useState("");
  const [designs, setDesigns] = useState<Record<string, RingDesign>>({});
  const [loaded, setLoaded] = useState(false);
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
                  : "fingerprint",
              transform: { ...item.transform },
            } satisfies RingDesign,
          ];
        }),
      );
      setOrder(storedOrder);
      setDesigns(nextDesigns);
      setActiveItemId(
        storedOrder.items.find((item) => !item.personalizationConfirmed)?.id ??
          storedOrder.items[0]?.id ??
          "",
      );
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  const activeItem = order?.items.find((item) => item.id === activeItemId);
  const design = activeItemId ? designs[activeItemId] : undefined;
  const product = activeItem ? getPrototypeProduct(activeItem.productId) : null;
  const materials = useMemo(
    () => buildStudioMaterialOptions(product?.availableMaterials),
    [product],
  );
  const gemstones = useMemo(
    () => buildStudioGemstoneOptions(product?.availableGemstones),
    [product],
  );
  const studioConfig = useMemo(
    () =>
      design
        ? designToCatalogStudioConfig(
            design,
            materials,
            gemstones,
            product?.model3dUrl,
          )
        : null,
    [design, gemstones, materials, product?.model3dUrl],
  );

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

  const saveCurrentRing = () => {
    if (!order || !design || !activeItem) return;
    const next = withPrototypeRingPersonalization(
      order,
      activeItem.id,
      design.transform,
    );
    savePrototypeOrderRecord(next);
    setOrder(next);
    if (next.status === "waiting-acceptance") {
      router.push("/order-status");
      return;
    }
    const nextItem = next.items.find((item) => !item.personalizationConfirmed);
    if (nextItem) setActiveItemId(nextItem.id);
  };

  if (!loaded) {
    return <main className="min-h-dvh bg-[#f7f1e8]" />;
  }

  if (!order || !design || !activeItem || !studioConfig) {
    return (
      <main className="grid min-h-dvh place-items-center bg-[#f7f1e8] px-6 text-center text-ring-primary">
        <div>
          <h1 className="font-serif text-4xl">Personalization unavailable</h1>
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

  return (
    <main className="relative isolate h-dvh overflow-hidden bg-[#f7f1e8] text-ring-primary">
      <DesignerStage
        studioConfig={studioConfig}
        motionRef={motionRef}
        washRef={washRef}
        handStageRef={handStageRef}
        handImageRef={handImageRef}
        lightSweepRef={lightSweepRef}
        lockedSurface={design.package ?? undefined}
      />

      <header className="absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-4 p-5 sm:p-7">
        <div>
          <Link
            href="/order-status"
            className="inline-flex items-center gap-2 text-[10px] tracking-[0.2em] text-shop-muted uppercase hover:text-ring-primary"
          >
            <ArrowLeft size={14} /> Orders
          </Link>
          <p className={cn(tw.label, "mt-5 text-ring-accent")}>
            Personalization Studio
          </p>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl">
            {activeItem.name}
          </h1>
          <p className="mt-1 text-sm text-shop-muted">
            {activeItem.personalization} · Ring {activeIndex + 1}
          </p>
        </div>
        {order.items.length === 2 ? (
          <div className="flex rounded-full border border-ring-primary/10 bg-white/65 p-1 backdrop-blur-xl">
            {order.items.map((item, index) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveItemId(item.id)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs transition-colors",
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

      <section className="absolute inset-x-3 bottom-3 z-30 mx-auto max-w-4xl rounded-[1.5rem] border border-ring-primary/10 bg-[#fffdf9]/92 p-5 shadow-[0_22px_70px_rgba(10,21,25,0.14)] backdrop-blur-2xl sm:inset-x-6 sm:bottom-6 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end">
          <div className="grid flex-1 gap-4 sm:grid-cols-3">
            <TransformControl
              label="Position"
              value={design.transform.orbit}
              min={-1}
              max={1}
              step={0.01}
              onChange={(orbit) => patchTransform({ orbit })}
            />
            <TransformControl
              label="Scale"
              value={design.transform.scale}
              min={0.6}
              max={1.5}
              step={0.01}
              onChange={(scale) => patchTransform({ scale })}
            />
            <TransformControl
              label="Rotation"
              value={design.transform.rotate}
              min={-180}
              max={180}
              step={1}
              onChange={(rotate) => patchTransform({ rotate })}
            />
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() =>
                patchTransform({ orbit: 0.15, scale: 1, rotate: 0 })
              }
              aria-label="Reset placement"
              className="grid size-12 cursor-pointer place-items-center rounded-full border border-ring-primary/12 hover:border-ring-accent"
            >
              <RotateCcw size={15} />
            </button>
            <button
              type="button"
              onClick={saveCurrentRing}
              className={cn(
                tw.btnPrimary,
                "inline-flex items-center justify-center gap-2 px-6 py-3.5",
              )}
            >
              {order.items.length === 2 && activeIndex === 0
                ? "Save and continue"
                : "Save personalization"}
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
        <p className="mt-4 text-center text-[11px] text-shop-muted">
          Placement is limited to the engraving surface defined by this Ring
          Template.
        </p>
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
