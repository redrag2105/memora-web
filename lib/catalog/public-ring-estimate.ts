import { z } from "zod";
import {
  listPublicRingTemplates, publicRingPackageSchema, publicRingTemplateIdSchema, readPublicRingCatalogDetails, readPublicRingTemplate,
  type PublicRingEstimateVariant, type PublicRingPackage, type PublicRingTemplate,
} from "./public-catalog.ts";
import { retailCarePlanCode, retailCarePlanQuote } from "./retail-care-plan.ts";
import { certifiedStoneSelection, optionalCertifiedSlots } from "./public-certified-stones.ts";

// Scope to the exact public configuration validated against both calculation endpoints.
const verifiedStone = {
  templateCode: "BAR_001_SW",
  templateId: "044cd74f-3d57-46d6-8d6e-08ab9d674b0e",
  variantId: "fdc2800e-9cb4-414c-b1c3-632d12487b27",
  materialId: "571d792e-7bab-459e-b709-8e96190d54d3",
  materialName: "White Gold 18K",
  targetSize: 12,
  personalizationPackage: "NONE",
  slotNumber: 1,
  groupId: "ac331a1b-0060-4795-b36d-1e48f6b40fd5",
  optionId: "695b58e3-b9b0-4684-b2ba-fb9a8f8bfa53",
} as const;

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

const publicGemstoneOptionsSchema = z.object({
  statusCode: z.literal(200),
  data: z.array(z.object({
    id: z.string(),
    name: z.string().trim().min(1),
    stoneCode: z.string(),
    stoneType: z.string(),
    shape: z.string(),
    isCertified: z.boolean(),
    status: z.string(),
  })),
});

type EstimatePath = "/catalog/configurations/validate" | "/pricing/estimates";
type ReadPublicApi = (path: string) => Promise<unknown>;

type QuotedGemstone = { optionId: string; name: string; slotNumber: number };
export type PublicStandardEstimateStone = QuotedGemstone & {
  variantId: string;
  targetSize: number;
  personalizationPackage: PublicRingPackage;
};

export type PublicRingEstimate = {
  currency: "VND";
  estimatedTotal: number;
  breakdown: { baseBlankPrice: number; personalizationFee: number; resizeFee: number };
  gemstone?: QuotedGemstone & { price: number; certifiedGemstoneId?: string; priceVersionId?: string };
  carePlan?: z.infer<typeof retailCarePlanQuote>;
};

export async function readPublicStandardStone(
  template: Pick<PublicRingTemplate, "id" | "templateCode">,
  specifications: {
    estimateVariants: PublicRingEstimateVariant[];
    slots: { slotNumber: number; slotType: string; isRequired: boolean; gemstoneGroupId?: string }[];
    packages: PublicRingPackage[];
  },
  read: ReadPublicApi,
): Promise<PublicStandardEstimateStone | undefined> {
  const { templateId, templateCode, variantId, materialName, targetSize, personalizationPackage, slotNumber, groupId, optionId } = verifiedStone;
  if (template.id !== templateId || template.templateCode !== templateCode ||
      !specifications.packages.includes(personalizationPackage) ||
      !specifications.estimateVariants.some((variant) => variant.id === variantId &&
        variant.materialName === materialName && variant.standardSize === targetSize)) return;

  const slots = specifications.slots.filter((slot) => slot.slotNumber === slotNumber);
  if (slots.length !== 1 || slots[0].slotType !== "CENTER_STONE" ||
      slots[0].isRequired || slots[0].gemstoneGroupId !== groupId) return;

  const options = publicGemstoneOptionsSchema.parse(
    await read("/catalog/gemstone-options?isCertified=false&page=1&limit=100"),
  );
  const optionsWithId = options.data.filter(({ id }) => id === optionId);
  const option = optionsWithId[0];
  if (optionsWithId.length !== 1 || option.status !== "ACTIVE" || option.isCertified ||
      option.stoneCode !== "DIA_LAB_ROUND_050" || option.stoneType !== "LAB_GROWN_DIAMOND" ||
      option.shape !== "ROUND" || /\b(?:auto\s*test|test payment)\b/i.test(option.name)) return;

  return { optionId, name: option.name, slotNumber, variantId, targetSize, personalizationPackage };
}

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
  if (gemstoneOptionId && gemstoneSlotNumber === undefined && (gemstoneOptionId !== verifiedStone.optionId || templateCode !== verifiedStone.templateCode ||
      variantId !== verifiedStone.variantId || targetSize !== verifiedStone.targetSize ||
      personalizationPackage !== verifiedStone.personalizationPackage)) {
    throw new PublicRingEstimateError(422, "Unavailable gemstone estimate configuration");
  }

  const template = templateId
    ? await readPublicRingTemplate(templateId, read)
    : (await listPublicRingTemplates(read)).find((item) => item.templateCode === templateCode);
  if (template?.templateCode !== templateCode) throw new PublicRingEstimateError(422, "Unavailable estimate template");

  const { estimateConfigurations, packages, slots, standardStones } = await readPublicRingCatalogDetails(template.id, read);
  const variant = estimateConfigurations.find(({ id }) => id === variantId);
  if (!variant || !packages.includes(personalizationPackage) || targetSize < variant.minSize || targetSize > variant.maxSize) {
    throw new PublicRingEstimateError(422, "Unavailable estimate configuration");
  }

  let stone: QuotedGemstone | undefined;
  if (gemstoneOptionId) {
    if (standardStones !== undefined) {
      stone = standardStones.find((option) => option.optionId === gemstoneOptionId &&
        option.variantId === variantId && option.slotNumber === gemstoneSlotNumber);
    } else if (variant.materialId === verifiedStone.materialId && gemstoneOptionId === verifiedStone.optionId &&
        targetSize === verifiedStone.targetSize && personalizationPackage === verifiedStone.personalizationPackage &&
        (gemstoneSlotNumber === undefined || gemstoneSlotNumber === verifiedStone.slotNumber)) {
      stone = await readPublicStandardStone(template, { estimateVariants: [variant], packages, slots }, read);
    }
    if (!stone) throw new PublicRingEstimateError(422, "Unavailable gemstone estimate configuration");
  }
  if (certifiedStone && !optionalCertifiedSlots(slots).includes(certifiedStone.slotNumber)) {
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
      : stone && standardStones !== undefined ? { gemstoneSelections }
      : { gemstoneOptionIds: stone ? [stone.optionId] : [] }),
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
      (stone && (standardStones === undefined ? (personalizationFee !== 0 || resizeFee !== 0) : gemstoneLine.slotNumber !== stone.slotNumber))
    : gemstoneLineItems.length !== 0 || gemstonesPrice !== 0) {
    throw new PublicRingEstimateError(certifiedStone ? 422 : 502, "Inconsistent gemstone estimate");
  }
  if (Boolean(maintenancePlan) !== (maintenancePlanFee > 0) ||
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
