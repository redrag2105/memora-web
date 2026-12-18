import { z } from "zod";
import {
  listPublicRingTemplates, publicRingPackageSchema, publicRingTemplateIdSchema, readPublicRingCatalogDetails, readPublicRingTemplate,
} from "./public-catalog.ts";
import { retailCarePlanCode, retailCarePlanQuote } from "./retail-care-plan.ts";
import { certifiedStoneSelection, optionalCertifiedSlots } from "./public-certified-stones.ts";
import { certifiedPricePair, distinctGemstoneChoices, gemstoneChoiceSchema, gemstoneLimit, type GemstoneChoice } from "./gemstone-selection.ts";

const estimateRequestSchema = z.strictObject({
  templateCode: z.string().min(1).max(80),
  templateId: publicRingTemplateIdSchema.optional(),
  variantId: z.uuid(),
  targetSize: z.number().positive(),
  personalizationPackage: publicRingPackageSchema,
  gemstoneOptionId: z.uuid().optional(),
  gemstoneSlotNumber: z.int().nonnegative().optional(),
  certifiedStone: certifiedStoneSelection.optional(),
  gemstones: z.array(gemstoneChoiceSchema.refine(certifiedPricePair)).min(1).max(gemstoneLimit).refine(distinctGemstoneChoices).optional(),
  maintenancePlan: z.literal(retailCarePlanCode).optional(),
}).refine(({ gemstoneOptionId, gemstoneSlotNumber, certifiedStone, gemstones }) =>
  (!gemstoneOptionId || !certifiedStone) && (gemstoneSlotNumber === undefined || Boolean(gemstoneOptionId)) &&
  !(gemstones && (gemstoneOptionId || certifiedStone)));

const validationResponseSchema = z.object({
  statusCode: z.literal([200, 201]),
  data: z.discriminatedUnion("isValid", [
    z.object({ isValid: z.literal(false) }),
    z.object({ isValid: z.literal(true), templateVariantId: z.uuid(), isResizeAllowed: z.boolean() }),
  ]),
});

const amount = z.number().int().nonnegative();
const pricingResponseSchema = z.object({
  statusCode: z.literal(200),
  data: z.object({
    currency: z.literal("VND"),
    estimatedTotal: amount.positive(),
    gemstoneLineItems: z.array(z.object({
      gemstoneOptionId: z.uuid(), price: amount.positive(), certifiedGemstoneId: z.uuid().optional(),
      slotNumber: z.int().nonnegative().optional(), priceVersionId: z.uuid().optional(),
    })).optional(),
    breakdown: z.strictObject({
      baseBlankPrice: amount.positive(),
      gemstonesPrice: amount,
      personalizationFee: amount,
      resizeFee: amount,
      maintenancePlanFee: amount.default(0),
    }),
  }),
});

type EstimatePath = "/catalog/configurations/validate" | "/pricing/estimates";
type ReadPublicApi = (path: string) => Promise<unknown>;
type EstimateMeasurement = (stage: "verify-response", elapsed: number) => void;
type EstimateOptions = { measure?: EstimateMeasurement; overlapReads?: boolean };

function readAhead<T>(work: () => Promise<T>) {
  return work().then((value) => ({ value }), (error: unknown) => ({ error }));
}

async function readResult<T>(pending: ReturnType<typeof readAhead<T>>) {
  const result = await pending;
  if ("error" in result) throw result.error;
  return result.value;
}

type QuotedGemstone = GemstoneChoice & { name: string; price: number };
export type PublicRingEstimate = {
  currency: "VND";
  estimatedTotal: number;
  breakdown: { baseBlankPrice: number; personalizationFee: number; resizeFee: number };
  gemstone?: QuotedGemstone;
  gemstones?: QuotedGemstone[];
  carePlan?: z.infer<typeof retailCarePlanQuote>;
};

export class PublicRingEstimateError extends Error {
  readonly status: 400 | 422 | 502;

  constructor(status: PublicRingEstimateError["status"], message: string) {
    super(message);
    this.name = "PublicRingEstimateError";
    this.status = status;
  }
}

export async function estimatePublicRing(
  input: unknown,
  read: ReadPublicApi,
  calculate: (path: EstimatePath, body: Record<string, unknown>) => Promise<unknown>,
  options?: EstimateOptions,
): Promise<PublicRingEstimate> {
  const request = estimateRequestSchema.safeParse(input);
  if (!request.success) throw new PublicRingEstimateError(400, "Invalid estimate request");
  const { templateCode, templateId, variantId, targetSize, personalizationPackage, gemstoneOptionId, gemstoneSlotNumber, certifiedStone, gemstones, maintenancePlan } = request.data;
  if (gemstoneOptionId && gemstoneSlotNumber === undefined) {
    throw new PublicRingEstimateError(422, "Choose the exact gemstone slot for this estimate");
  }

  const catalogDetails = (id: string) => readPublicRingCatalogDetails(id, read, undefined, { includeRequiredGemstones: true });
  const templateRead = templateId
    ? readPublicRingTemplate(templateId, read)
    : listPublicRingTemplates(read).then((templates) => templates.find((item) => item.templateCode === templateCode));
  const earlyDetails = templateId && options?.overlapReads ? readAhead(() => catalogDetails(templateId)) : undefined;
  const template = await templateRead;
  if (template?.templateCode !== templateCode) throw new PublicRingEstimateError(422, "Unavailable estimate template");

  const { estimateConfigurations, packages, slots, standardStones, gemstoneCompatibility, resizePoliciesAvailable } =
    await (earlyDetails ? readResult(earlyDetails) : catalogDetails(template.id));
  const variant = estimateConfigurations.find(({ id }) => id === variantId);
  if (!variant || variant.inStock === false || !packages.includes(personalizationPackage) ||
      (resizePoliciesAvailable && (targetSize < variant.minSize || targetSize > variant.maxSize))) {
    throw new PublicRingEstimateError(422, "Unavailable estimate configuration");
  }

  const choices: GemstoneChoice[] = gemstones ?? (certifiedStone
    ? [{ optionId: certifiedStone.optionId, slotNumber: certifiedStone.slotNumber,
      certifiedGemstoneId: certifiedStone.id, priceVersionId: certifiedStone.priceVersionId }]
    : gemstoneOptionId && gemstoneSlotNumber !== undefined ? [{ optionId: gemstoneOptionId, slotNumber: gemstoneSlotNumber }] : []);
  if (choices.length && gemstoneCompatibility.state !== "complete") {
    throw new PublicRingEstimateError(502, "Gemstone compatibility is unavailable");
  }
  if (slots.some(({ slotNumber, isRequired }) => isRequired && !choices.some((choice) => choice.slotNumber === slotNumber))) {
    throw new PublicRingEstimateError(422, "A required gemstone position has no selection");
  }
  const eligibleCertified = optionalCertifiedSlots(slots, { includeRequired: true });
  const selectedStones = choices.map((stone) => {
    const matches = (option: { optionId: string; variantId: string; slotNumber: number; inStock?: boolean }) =>
      option.optionId === stone.optionId && option.variantId === variantId &&
      option.slotNumber === stone.slotNumber && option.inStock !== false;
    const option = stone.certifiedGemstoneId
      ? eligibleCertified.includes(stone.slotNumber) && gemstoneCompatibility.state === "complete" &&
        gemstoneCompatibility.stones.find((item) => item.isCertified && matches(item))
      : standardStones?.find(matches);
    if (!option) throw new PublicRingEstimateError(422, stone.certifiedGemstoneId
      ? "Unavailable certified gemstone slot" : "Unavailable gemstone estimate configuration");
    return { ...stone, name: stone.certifiedGemstoneId ? "Certified gemstone" : option.name };
  });
  const gemstoneSelections = selectedStones.map(({ slotNumber, optionId }) => ({ slotNumber, gemstoneOptionId: optionId }));

  const resizing = targetSize !== variant.standardSize;
  const validationRead = calculate("/catalog/configurations/validate", {
    templateId: template.id,
    materialId: variant.materialId,
    standardSize: variant.standardSize,
    targetSize,
    personalizationPackage,
    gemstoneSelections,
  });
  const priceRing = () => calculate("/pricing/estimates", {
    templateVariantId: variant.id,
    targetSize,
    personalizationPackage,
    ...(selectedStones.length ? { gemstoneSelections: selectedStones.map(({ slotNumber, optionId, certifiedGemstoneId }) =>
      ({ slotNumber, gemstoneOptionId: optionId, ...(certifiedGemstoneId && { certifiedGemstoneId }) })) } : { gemstoneOptionIds: [] }),
    ...(maintenancePlan && { maintenancePlan }),
  });
  // These reads are independent for a catalog-checked, standard-size blank. The quote still requires both results.
  const earlyPrice = options?.overlapReads && personalizationPackage === "NONE" && !resizing && !selectedStones.length && !maintenancePlan
    ? readAhead(priceRing) : undefined;
  const validation = validationResponseSchema.safeParse(await validationRead);
  if (!validation.success) throw new PublicRingEstimateError(502, "Invalid configuration validation response");
  const check = validation.data.data;
  if (!check.isValid || (resizing && !check.isResizeAllowed)) {
    throw new PublicRingEstimateError(422, "Estimate configuration rejected");
  }
  if (check.templateVariantId !== variant.id) throw new PublicRingEstimateError(502, "Validation returned a different variant");

  const pricingPayload = await (earlyPrice ? readResult(earlyPrice) : priceRing());
  const verificationStarted = performance.now();
  const pricing = pricingResponseSchema.safeParse(pricingPayload);
  if (!pricing.success) throw new PublicRingEstimateError(502, "Invalid pricing estimate response");
  const {
    currency, estimatedTotal, gemstoneLineItems = [],
    breakdown: { baseBlankPrice, gemstonesPrice, personalizationFee, resizeFee, maintenancePlanFee },
  } = pricing.data.data;
  const mismatch = () => new PublicRingEstimateError(selectedStones.some(({ certifiedGemstoneId }) => certifiedGemstoneId) ? 422 : 502, "Inconsistent gemstone estimate");
  if (gemstoneLineItems.length !== selectedStones.length ||
      gemstoneLineItems.reduce((sum, { price }) => sum + price, 0) !== gemstonesPrice) {
    throw mismatch();
  }
  const quoted = selectedStones.map((stone) => {
    const line = gemstoneLineItems.find(({ slotNumber }) => slotNumber === stone.slotNumber);
    if (!line || line.gemstoneOptionId !== stone.optionId || line.certifiedGemstoneId !== stone.certifiedGemstoneId ||
        (stone.certifiedGemstoneId && line.priceVersionId !== stone.priceVersionId)) throw mismatch();
    return { ...stone, price: line.price };
  });
  if ((personalizationPackage === "NONE" && personalizationFee !== 0) || (!resizing && resizeFee !== 0) ||
      Boolean(maintenancePlan) !== (maintenancePlanFee > 0) ||
      baseBlankPrice + gemstonesPrice + personalizationFee + resizeFee + maintenancePlanFee !== estimatedTotal) {
    throw new PublicRingEstimateError(502, "Inconsistent pricing estimate total");
  }
  const carePlan = maintenancePlan && { code: maintenancePlan, fee: maintenancePlanFee };
  options?.measure?.("verify-response", performance.now() - verificationStarted);
  return { currency, estimatedTotal, breakdown: { baseBlankPrice, personalizationFee, resizeFee },
    ...(gemstones ? { gemstones: quoted } : quoted[0] ? { gemstone: quoted[0] } : {}),
    ...(carePlan && { carePlan }) };
}
