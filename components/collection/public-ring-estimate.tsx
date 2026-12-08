"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { AddToCart } from "@/components/collection/add-to-cart";
import { CertifiedStonePicker } from "@/components/collection/certified-stone-picker";
import { useStorefrontMode } from "@/components/shared/storefront-mode-provider";
import { storefrontTemplateCodeSchema, type PublicRingPackage } from "@/lib/catalog/public-catalog";
import type { PublicStandardEstimateStone } from "@/lib/catalog/public-ring-estimate";
import type { CertifiedStoneView } from "@/lib/catalog/public-certified-stones";
import { retailCarePlanCode, retailCarePlanLabel, retailCarePlanQuote } from "@/lib/catalog/retail-care-plan";
import { formatVND } from "@/lib/formatters";

type EstimateVariant = {
  id: string;
  materialName: string;
  standardSize: number;
  minSize: number;
  maxSize: number;
};

const priceSchema = z.object({
  currency: z.literal("VND"),
  estimatedTotal: z.number().positive(),
  breakdown: z.object({
    baseBlankPrice: z.number().positive(),
    personalizationFee: z.number().nonnegative(),
    resizeFee: z.number().nonnegative(),
  }),
  gemstone: z.object({
    optionId: z.uuid(),
    name: z.string().trim().min(1),
    slotNumber: z.number().int().nonnegative(),
    price: z.number().positive(),
    certifiedGemstoneId: z.uuid().optional(),
    priceVersionId: z.uuid().optional(),
  }).optional(),
  carePlan: retailCarePlanQuote.optional(),
});
const errorSchema = z.object({ error: z.string().trim().min(1) });
type EstimateState =
  | { phase: "idle" | "pending" }
  | { phase: "error"; message: string }
  | { phase: "ready"; estimate: z.infer<typeof priceSchema> };

const controlClass = "w-full min-w-0 rounded-lg border border-ring-primary/20 bg-white px-3 py-2.5 text-base text-ring-primary focus-visible:outline-2 focus-visible:outline-ring-primary";
const estimateUnavailable = "An estimate is temporarily unavailable. Please try again.";

export function PublicRingEstimate({
  templateCode,
  templateId,
  variants,
  defaultVariantId,
  packages,
  standardStone,
  certifiedSlots = [],
}: {
  templateCode: string;
  templateId: string;
  variants: EstimateVariant[];
  defaultVariantId?: string | null;
  packages: { value: PublicRingPackage; label: string }[];
  standardStone?: PublicStandardEstimateStone;
  certifiedSlots?: number[];
}) {
  const { accountEnabled, guestCartEnabled } = useStorefrontMode();
  const cartTemplate = storefrontTemplateCodeSchema.safeParse(templateCode).data;
  const headingId = useId();
  const initialVariant = defaultVariantId === undefined ? variants[0] : variants.find(({ id }) => id === defaultVariantId);
  const [variantId, setVariantId] = useState(initialVariant?.id ?? "");
  const [targetSize, setTargetSize] = useState(() => String(initialVariant?.standardSize ?? ""));
  const [personalizationPackage, setPackage] = useState<PublicRingPackage | "">(
    packages.find(({ value }) => value === "NONE")?.value ?? packages[0]?.value ?? "",
  );
  const [includeStone, setIncludeStone] = useState(false);
  const [certifiedStone, setCertifiedStone] = useState<CertifiedStoneView>();
  const [slotSelection, setSlotSelection] = useState<number>();
  const certifiedSlot = slotSelection ?? certifiedSlots[0];
  const [includeCarePlan, setIncludeCarePlan] = useState(false);
  const [state, setState] = useState<EstimateState>({ phase: "idle" });
  const request = useRef<{ active: AbortController | null }>({ active: null });
  const variant = variants.find(({ id }) => id === variantId);
  const supportedStone = standardStone && standardStone.variantId === variantId &&
    standardStone.targetSize === Number(targetSize) &&
    standardStone.personalizationPackage === personalizationPackage ? standardStone : undefined;

  useEffect(() => {
    const operation = request.current;
    return () => { operation.active?.abort(); };
  }, []);

  function clearEstimate() {
    request.current.active?.abort();
    request.current.active = null;
    setState({ phase: "idle" });
  }

  function changeConfiguration() {
    clearEstimate();
    setIncludeStone(false);
    setCertifiedStone(undefined);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const operation = request.current;
    if (operation.active || !variant || !personalizationPackage) return;

    const size = Number(targetSize);
    if (!targetSize || !Number.isFinite(size) || size < variant.minSize || size > variant.maxSize) {
      setState({ phase: "error", message: "Choose a target size within the range shown." });
      return;
    }

    const controller = new AbortController();
    const selectedStone = includeStone ? supportedStone : undefined;
    operation.active = controller;
    setState({ phase: "pending" });
    try {
      const response = await fetch("/api/catalog/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        cache: "no-store",
        signal: controller.signal,
        body: JSON.stringify({
          templateCode, templateId, variantId, targetSize: size, personalizationPackage,
          ...(selectedStone && { gemstoneOptionId: selectedStone.optionId }),
          ...(certifiedStone && { certifiedStone: { id: certifiedStone.id, optionId: certifiedStone.optionId,
            slotNumber: certifiedStone.slotNumber, priceVersionId: certifiedStone.priceVersionId } }),
          ...(includeCarePlan && { maintenancePlan: retailCarePlanCode }),
        }),
      });
      const payload: unknown = await response.json();
      if (operation.active !== controller || controller.signal.aborted) return;
      if (!response.ok) {
        const result = errorSchema.safeParse(payload);
        setState({ phase: "error", message: result.success ? result.data.error : estimateUnavailable });
        return;
      }
      const result = priceSchema.safeParse(payload);
      const matchesGemstone = result.success &&
        result.data.gemstone?.optionId === (certifiedStone?.optionId ?? selectedStone?.optionId) &&
        result.data.gemstone?.slotNumber === (certifiedStone?.slotNumber ?? selectedStone?.slotNumber) &&
        result.data.gemstone?.certifiedGemstoneId === certifiedStone?.id &&
        result.data.gemstone?.priceVersionId === certifiedStone?.priceVersionId &&
        (!certifiedStone || result.data.gemstone?.price === certifiedStone.price);
      const matchesCarePlan = result.success && result.data.carePlan?.code === (includeCarePlan ? retailCarePlanCode : undefined);
      setState(result.success && matchesGemstone && matchesCarePlan
        ? { phase: "ready", estimate: result.data }
        : { phase: "error", message: estimateUnavailable });
    } catch {
      if (operation.active === controller && !controller.signal.aborted) {
        setState({ phase: "error", message: estimateUnavailable });
      }
    } finally {
      if (operation.active === controller) operation.active = null;
    }
  }

  return (
    <section aria-labelledby={headingId} className="mt-7 border-t border-ring-primary/15 pt-6">
      <h3 id={headingId} className="font-serif text-2xl leading-tight">Estimate price</h3>
      {variants.length && packages.length ? (
        <>
          {defaultVariantId === null && !variant && (
            <p className="mt-3 text-sm" role="status">The linked material is unavailable for estimates. Choose a material and size to continue.</p>
          )}
          <form method="post" onSubmit={submit} className="mt-5">
            <div className="grid gap-4 md:grid-cols-[1.35fr_0.85fr_1fr]">
              <label className="grid min-w-0 content-start gap-1.5 text-sm font-semibold">
                Material and standard size
                <select
                  name="variantId"
                  value={variantId}
                  className={controlClass}
                  required
                  onChange={(event) => {
                    const next = variants.find(({ id }) => id === event.target.value);
                    if (!next) return;
                    changeConfiguration();
                    setVariantId(next.id);
                    setTargetSize(String(next.standardSize));
                  }}
                >
                  {!variant && <option value="" disabled>Choose material and size</option>}
                  {variants.map(({ id, materialName, standardSize }) => (
                    <option key={id} value={id}>{materialName} · Size {standardSize}</option>
                  ))}
                </select>
              </label>
              <div className="min-w-0">
                <label className="grid gap-1.5 text-sm font-semibold">
                  Target size
                  <input
                    name="targetSize"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min={variant?.minSize}
                    max={variant?.maxSize}
                    value={targetSize}
                    className={controlClass}
                    aria-describedby={variant ? `${headingId}-size-range` : undefined}
                    disabled={!variant}
                    required
                    onChange={(event) => {
                      changeConfiguration();
                      setTargetSize(event.target.value);
                    }}
                  />
                </label>
                {variant && <p id={`${headingId}-size-range`} className="mt-1.5 text-xs text-ring-primary/75">
                  {variant.minSize === variant.maxSize ? `Size ${variant.standardSize}` : `Sizes ${variant.minSize}–${variant.maxSize}`}
                </p>}
              </div>
              <label className="grid min-w-0 content-start gap-1.5 text-sm font-semibold">
                Personalization package
                <select
                  name="personalizationPackage"
                  value={personalizationPackage}
                  className={controlClass}
                  onChange={(event) => {
                    const next = packages.find(({ value }) => value === event.target.value);
                    if (!next) return;
                    changeConfiguration();
                    setPackage(next.value);
                  }}
                >
                  {packages.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            </div>
            {supportedStone ? (
              <label className="mt-4 grid max-w-sm gap-1.5 text-sm font-semibold">
                Gemstone
                <select
                  name="gemstoneOptionId"
                  value={includeStone ? supportedStone.optionId : ""}
                  className={controlClass}
                  onChange={(event) => {
                    clearEstimate();
                    const useStandard = event.target.value === supportedStone.optionId;
                    if (useStandard) setCertifiedStone(undefined);
                    setIncludeStone(useStandard);
                  }}
                >
                  <option value="">{certifiedStone ? "Use selected certified stone" : "No gemstone"}</option>
                  <option value={supportedStone.optionId}>{supportedStone.name} · Slot {supportedStone.slotNumber}</option>
                </select>
              </label>
            ) : standardStone ? (
              <p className="mt-3 text-sm text-ring-primary/80">
                For the lab-grown diamond estimate, choose White Gold 18K, target size {standardStone.targetSize} and No personalization.
              </p>
            ) : null}
            {variant && certifiedSlot !== undefined && (
              <div className="mt-4">
                {certifiedSlots.length > 1 && <label className="grid max-w-sm gap-1.5 text-sm font-semibold">
                  Certified gemstone position
                  <select className={controlClass} value={certifiedSlot} onChange={(event) => {
                    clearEstimate();
                    setCertifiedStone(undefined);
                    setSlotSelection(Number(event.target.value));
                  }}>
                    {certifiedSlots.map((slot) => <option key={slot} value={slot}>Slot {slot}</option>)}
                  </select>
                </label>}
                <CertifiedStonePicker key={`${variant.id}:${certifiedSlot}`} templateId={templateId}
                  variantId={variant.id} slotNumber={certifiedSlot} selected={certifiedStone} onSelect={(stone) => {
                    clearEstimate();
                    setIncludeStone(false);
                    setCertifiedStone(stone);
                  }} />
              </div>
            )}
            <div className="mt-4 max-w-md rounded-xl border border-ring-primary/15 bg-white/60 px-4 py-3">
              <label className="flex cursor-pointer items-start gap-3 text-sm font-semibold">
                <input type="checkbox" checked={includeCarePlan} aria-describedby={`${headingId}-care-plan`}
                  className="mt-0.5 size-4 shrink-0 accent-ring-primary"
                  onChange={(event) => { clearEstimate(); setIncludeCarePlan(event.currentTarget.checked); }} />
                Add the {retailCarePlanLabel}
              </label>
              <p id={`${headingId}-care-plan`} className="mt-1 pl-7 text-xs leading-relaxed text-ring-primary/75">
                Up to two cleaning, polishing or light refinishing services per 12 months. Coverage starts after handover.
              </p>
            </div>
            <button
              type="submit"
              disabled={!variant || state.phase === "pending"}
              className="mt-4 rounded-full bg-ring-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-ring-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary disabled:opacity-60"
            >
              Estimate price
            </button>
          </form>
          <div role="status">
            {state.phase === "pending" ? <p className="mt-3 text-sm">Estimating…</p> : null}
            {state.phase === "ready" ? (
              <dl className="mt-4 max-w-md rounded-xl border border-ring-primary/10 bg-white/60 px-4 py-3 text-sm">
                <div className="flex items-baseline justify-between gap-3 pb-2">
                  <dt className="font-semibold">Estimated total</dt>
                  <dd className="text-base font-semibold">{formatVND(state.estimate.estimatedTotal)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-t border-ring-primary/10 pt-2">
                  <dt>Ring blank</dt>
                  <dd>{formatVND(state.estimate.breakdown.baseBlankPrice)}</dd>
                </div>
                {state.estimate.gemstone && (
                  <div className="mt-1 flex justify-between gap-3">
                    <dt className="min-w-0 wrap-anywhere">{certifiedStone
                      ? `Certificate ${certifiedStone.provider ?? ""} ${certifiedStone.certificate}` : state.estimate.gemstone.name}
                      {" · Slot "}{state.estimate.gemstone.slotNumber}</dt>
                    <dd className="shrink-0">{formatVND(state.estimate.gemstone.price)}</dd>
                  </div>
                )}
                <div className="mt-1 flex justify-between gap-3">
                  <dt>Personalization</dt>
                  <dd>{formatVND(state.estimate.breakdown.personalizationFee)}</dd>
                </div>
                <div className="mt-1 flex justify-between gap-3">
                  <dt>Resize</dt>
                  <dd>{formatVND(state.estimate.breakdown.resizeFee)}</dd>
                </div>
                {state.estimate.carePlan && <div className="mt-1 flex justify-between gap-3">
                  <dt>{retailCarePlanLabel}</dt>
                  <dd className="shrink-0">{formatVND(state.estimate.carePlan.fee)}</dd>
                </div>}
              </dl>
            ) : null}
          </div>
          {cartTemplate && state.phase === "ready" && personalizationPackage &&
            (accountEnabled || guestCartEnabled) &&
            (personalizationPackage !== "NONE" || state.estimate.breakdown.personalizationFee === 0) && (
              <AddToCart
                templateCode={cartTemplate}
                templateId={templateId}
                variantId={variantId}
                targetSize={Number(targetSize)}
                personalizationPackage={personalizationPackage}
                gemstone={state.estimate.gemstone && { optionId: state.estimate.gemstone.optionId,
                  slotNumber: state.estimate.gemstone.slotNumber, price: state.estimate.gemstone.price,
                  certifiedGemstoneId: state.estimate.gemstone.certifiedGemstoneId, priceVersionId: state.estimate.gemstone.priceVersionId }}
                carePlan={state.estimate.carePlan}
                estimatedPrice={state.estimate.estimatedTotal}
              />
            )}
          {state.phase === "error" && <p role="alert" className="mt-3 text-sm text-red-800">{state.message}</p>}
        </>
      ) : <p className="mt-3 text-sm">No eligible configurations are available for an estimate.</p>}
    </section>
  );
}
