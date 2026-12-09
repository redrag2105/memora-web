import { z } from "zod";
import {
  listPublicRingTemplates, publicRingPackageSchema, publicRingTemplateIdSchema, readPublicRingCatalogDetails, readPublicRingTemplate,
} from "./public-catalog.ts";
import { retailCarePlanCode, retailCarePlanQuote } from "./retail-care-plan.ts";
import { certifiedStoneSelection, optionalCertifiedSlots } from "./public-certified-stones.ts";

const estimateRequestSchema = z.strictObject({
  templateCode: z.string().min(1).max(80),
  templateId: publicRingTemplateIdSchema.optional(),
  variantId: z.uuid(),
  targetSize: z.number().positive(),
  personalizationPackage: publicRingPackageSchema,
  gemstoneOptionId: z.uuid().optional(),
  gemstoneSlotNumber: z.int().nonnegative().optional(),
  certifiedStone: certifiedStoneSelection.optional(),
  maintenancePlan: z.literal(retailCarePlanCode).optional(),
}).refine(({ gemstoneOptionId, gemstoneSlotNumber, certifiedStone }) =>
  (!gemstoneOptionId || !certifiedStone) && (gemstoneSlotNumber === undefined || Boolean(gemstoneOptionId)));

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

type QuotedGemstone = { optionId: string; name: string; slotNumber: number };
export type PublicRingEstimate = {
  currency: "VND";
  estimatedTotal: number;
  breakdown: { baseBlankPrice: number; personalizationFee: number; resizeFee: number };
  gemstone?: QuotedGemstone & { price: number; certifiedGemstoneId?: string; priceVersionId?: string };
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
): Promise<PublicRingEstimate> {
  const request = estimateRequestSchema.safeParse(input);
  if (!request.success) throw new PublicRingEstimateError(400, "Invalid estimate request");
  const { templateCode, templateId, variantId, targetSize, personalizationPackage, gemstoneOptionId, gemstoneSlotNumber, certifiedStone, maintenancePlan } = request.data;
  if (gemstoneOptionId && gemstoneSlotNumber === undefined) {
    throw new PublicRingEstimateError(422, "Choose the exact gemstone slot for this estimate");
  }

  const template = templateId
    ? await readPublicRingTemplate(templateId, read)
    : (await listPublicRingTemplates(read)).find((item) => item.templateCode === templateCode);
  if (template?.templateCode !== templateCode) throw new PublicRingEstimateError(422, "Unavailable estimate template");

  const { estimateConfigurations, packages, slots, standardStones, gemstoneCompatibility } = await readPublicRingCatalogDetails(template.id, read);
  const variant = estimateConfigurations.find(({ id }) => id === variantId);
  if (!variant || variant.inStock === false || !packages.includes(personalizationPackage) ||
      targetSize < variant.minSize || targetSize > variant.maxSize) {
    throw new PublicRingEstimateError(422, "Unavailable estimate configuration");
  }

  let stone: QuotedGemstone | undefined;
  if (gemstoneOptionId) {
    stone = standardStones?.find((option) => option.optionId === gemstoneOptionId && option.variantId === variantId &&
      option.slotNumber === gemstoneSlotNumber && option.inStock !== false);
    if (!stone) throw new PublicRingEstimateError(422, "Unavailable gemstone estimate configuration");
  }
  if (certifiedStone && (!optionalCertifiedSlots(slots).includes(certifiedStone.slotNumber) ||
      gemstoneCompatibility.state !== "complete" || !gemstoneCompatibility.stones.some((option) =>
        option.isCertified && option.variantId === variantId && option.slotNumber === certifiedStone.slotNumber &&
        option.optionId === certifiedStone.optionId && option.inStock !== false))) {
    throw new PublicRingEstimateError(422, "Unavailable certified gemstone slot");
  }
  const selectedStone = certifiedStone ?? stone;
  const gemstoneSelections = selectedStone
    ? [{ slotNumber: selectedStone.slotNumber, gemstoneOptionId: selectedStone.optionId }] : [];

  const resizing = targetSize !== variant.standardSize;
  const validation = validationResponseSchema.safeParse(await calculate("/catalog/configurations/validate", {
    templateId: template.id,
    materialId: variant.materialId,
    standardSize: variant.standardSize,
    targetSize,
    personalizationPackage,
    gemstoneSelections,
  }));
  if (!validation.success) throw new PublicRingEstimateError(502, "Invalid configuration validation response");
  const check = validation.data.data;
  if (!check.isValid || check.templateVariantId !== variant.id || (resizing && !check.isResizeAllowed)) {
    throw new PublicRingEstimateError(422, "Estimate configuration rejected");
  }

  const pricing = pricingResponseSchema.safeParse(await calculate("/pricing/estimates", {
    templateVariantId: variant.id,
    targetSize,
    personalizationPackage,
    ...(certifiedStone ? { gemstoneSelections: [{ ...gemstoneSelections[0], certifiedGemstoneId: certifiedStone.id }] }
      : stone ? { gemstoneSelections } : { gemstoneOptionIds: [] }),
    ...(maintenancePlan && { maintenancePlan }),
  }));
  if (!pricing.success) throw new PublicRingEstimateError(502, "Invalid pricing estimate response");
  const {
    currency, estimatedTotal, gemstoneLineItems = [],
    breakdown: { baseBlankPrice, gemstonesPrice, personalizationFee, resizeFee, maintenancePlanFee },
  } = pricing.data.data;
  const gemstoneLine = gemstoneLineItems[0];
  if (selectedStone ? gemstoneLineItems.length !== 1 || gemstoneLine.gemstoneOptionId !== selectedStone.optionId ||
      gemstoneLine.price !== gemstonesPrice || gemstoneLine.certifiedGemstoneId !== certifiedStone?.id ||
      (certifiedStone && (gemstoneLine.slotNumber !== certifiedStone.slotNumber || gemstoneLine.priceVersionId !== certifiedStone.priceVersionId)) ||
      (stone && gemstoneLine.slotNumber !== stone.slotNumber)
    : gemstoneLineItems.length !== 0 || gemstonesPrice !== 0) {
    throw new PublicRingEstimateError(certifiedStone ? 422 : 502, "Inconsistent gemstone estimate");
  }
  if ((personalizationPackage === "NONE" && personalizationFee !== 0) || (!resizing && resizeFee !== 0) ||
      Boolean(maintenancePlan) !== (maintenancePlanFee > 0) ||
      baseBlankPrice + gemstonesPrice + personalizationFee + resizeFee + maintenancePlanFee !== estimatedTotal) {
    throw new PublicRingEstimateError(502, "Inconsistent pricing estimate total");
  }
  const gemstone = selectedStone && {
    optionId: selectedStone.optionId, name: stone?.name ?? "Certified gemstone", slotNumber: selectedStone.slotNumber, price: gemstonesPrice,
    ...(certifiedStone && { certifiedGemstoneId: certifiedStone.id, priceVersionId: certifiedStone.priceVersionId }),
  };
  const carePlan = maintenancePlan && { code: maintenancePlan, fee: maintenancePlanFee };
  return { currency, estimatedTotal, breakdown: { baseBlankPrice, personalizationFee, resizeFee }, ...(gemstone && { gemstone }),
    ...(carePlan && { carePlan }) };
}
