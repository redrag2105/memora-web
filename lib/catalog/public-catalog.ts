import { z } from "zod";
import { readGemstoneCompatibility } from "./gemstone-compatibility.ts";
import { readGemstoneAnchorMetadata } from "./gemstone-preview.ts";
import { engravingSurfaceTypeSchema, readEngravingAnchor } from "./studio-engraving.ts";
export type { StandardStoneOption } from "./gemstone-compatibility.ts";

// The public API also marks test records ACTIVE. Review additions to this list
// against the storefront assortment before exposing them here.
export const storefrontTemplateCodeSchema = z.enum([
  "BAR_001_SW",
  "BYPASS_001_SW",
  "SIGNET_001_FP",
  "SIGNET_002_FP",
  "SIGNET_003_FP",
]);
const storefrontTemplateCodes: readonly string[] = storefrontTemplateCodeSchema.options;
const pageSize = 100;
export const publicRingTemplateIdSchema = z.uuid();
const uuid = publicRingTemplateIdSchema;
const templateSchema = z.object({
  id: uuid,
  templateCode: z.string(),
  name: z.string().trim().min(1),
  description: z.string(),
  status: z.literal("ACTIVE"),
  engraveSurfaceType: engravingSurfaceTypeSchema.or(z.literal("NONE")).optional().catch(undefined),
  galleryImages: z.array(z.object({
    url: z.string(),
    sortOrder: z.number().int(),
  })).optional().catch(undefined),
});
const catalogPageSchema = z.object({
  statusCode: z.literal(200),
  data: z.array(z.unknown()),
  meta: z.object({ totalPages: z.number().int().nonnegative() }).optional(),
});
const catalogDetailSchema = z.object({
  statusCode: z.literal(200),
  data: templateSchema.extend({ status: z.string() }),
});
const catalogRingModelSchema = z.object({
  statusCode: z.literal(200),
  data: z.object({ templateId: uuid, glbUrl: z.url(), model3dAssetKey: z.string().optional(), mappingVersion: z.string().max(80).optional().catch(undefined),
    anchors: z.unknown().optional() }),
});
export const publicRingPackageSchema = z.enum(["NONE", "FINGERPRINT", "SOUNDWAVE"]);
const materialSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1),
  status: z.string(),
  materialCode: z.string().optional().catch(undefined),
});
const storefrontMaterialCodes = ["WG14K", "WG18K", "YG18K", "RG18K", "PT950"] as const;
export const publicCatalogMaterialCodeSchema = z.enum(storefrontMaterialCodes);
export const publicCatalogMaterialNames: Record<z.infer<typeof publicCatalogMaterialCodeSchema>, string> = {
  WG14K: "White Gold 14K", WG18K: "White Gold 18K", YG18K: "Yellow Gold 18K", RG18K: "Rose Gold 18K", PT950: "Platinum 950",
};
const materialListSchema = z.object({
  statusCode: z.literal(200),
  data: z.array(z.unknown()),
});
const publicCatalogMaterialSchema = materialSchema.extend({
  id: uuid,
  materialCode: publicCatalogMaterialCodeSchema,
  name: z.string().trim().min(1).max(120),
  status: z.literal("ACTIVE"),
});
const variantsForMaterialSchema = z.object({
  statusCode: z.literal(200),
  data: z.array(z.object({
    id: uuid,
    ringTemplateId: uuid,
    materialId: uuid,
    status: z.string(),
  })),
});
const gemstoneSlotSchema = z.object({
  id: uuid.optional(),
  ringTemplateId: uuid,
  slotNumber: z.number().int().nonnegative(),
  slotType: z.string(),
  gemstoneGroupId: z.string().optional(),
  isRequired: z.boolean(),
});
const gemstoneSlotsResponseSchema = z.object({
  statusCode: z.literal(200),
  data: z.array(gemstoneSlotSchema.pick({ ringTemplateId: true, slotNumber: true, isRequired: true })),
});
const specificationsSchema = z.object({
  statusCode: z.literal(200),
  data: z.object({
    templateId: uuid,
    availableMaterials: z.array(materialSchema),
    availableVariants: z.array(z.object({
      id: z.string(),
      ringTemplateId: uuid,
      materialId: z.string(),
      standardSize: z.number().positive(),
      status: z.string(),
      inStock: z.boolean().optional(),
    })),
    gemstoneSlots: z.array(gemstoneSlotSchema),
    allowedPersonalizationPackages: z.array(z.string()),
  }),
});
const resizePoliciesSchema = z.object({
  statusCode: z.literal(200),
  data: z.array(z.object({
    templateId: uuid,
    templateVariantId: z.string(),
    standardSize: z.number().positive(),
    minSize: z.number().positive(),
    maxSize: z.number().positive(),
  })),
});

export type PublicRingTemplate = z.infer<typeof templateSchema>;
export type PublicCatalogMaterial = z.infer<typeof publicCatalogMaterialSchema>;
export type PublicRingPackage = z.infer<typeof publicRingPackageSchema>;
export const publicRingPackageNames: Record<PublicRingPackage, string> = {
  NONE: "No personalization",
  FINGERPRINT: "Fingerprint",
  SOUNDWAVE: "SoundWave",
};

export function publicRingGallery(ring: PublicRingTemplate) {
  const images = (ring.galleryImages ?? []).filter(({ url }) => {
    try {
      const asset = new URL(url);
      return asset.origin === "https://cdn.memora.style" && !asset.username && !asset.password &&
        asset.pathname.startsWith(`/templates/${ring.id}/gallery/`);
    } catch {
      return false;
    }
  });
  return [...new Set(images.sort((a, b) => a.sortOrder - b.sortOrder).map(({ url }) => url))];
}
export type PublicRingEstimateVariant = {
  id: string;
  materialName: string;
  materialCode?: PublicCatalogMaterial["materialCode"];
  standardSize: number;
  minSize: number;
  maxSize: number;
  inStock?: boolean;
};
type ResolvedEstimateVariant = PublicRingEstimateVariant & { materialId: string };
type ReadPublicApi = (path: string) => Promise<unknown>;

export async function listPublicCatalogMaterials(read: ReadPublicApi): Promise<PublicCatalogMaterial[]> {
  const { data } = materialListSchema.parse(await read("/catalog/materials"));
  const active = data.flatMap((raw) => {
    const material = publicCatalogMaterialSchema.safeParse(raw).data;
    return material && !/\b(?:auto\s*test|test payment)\b/i.test(material.name) ? [material] : [];
  });
  return storefrontMaterialCodes.flatMap((code) => {
    const matches = active.filter(({ materialCode }) => materialCode === code);
    if (matches.length !== 1 || active.filter(({ id }) => id === matches[0].id).length !== 1) return [];
    return matches;
  });
}

export async function filterPublicRingTemplatesByMaterial(
  templates: PublicRingTemplate[],
  materialId: string,
  read: ReadPublicApi,
): Promise<{ matches: PublicRingTemplate[]; uncheckedCount: number }> {
  const selected = uuid.parse(materialId);
  const results = await Promise.allSettled(templates.map(async (template) => {
    const templateId = uuid.parse(template.id);
    const { data } = variantsForMaterialSchema.parse(await read(`/catalog/templates/${templateId}/variants?materialId=${selected}`));
    if (data.some((variant) => variant.ringTemplateId !== templateId || variant.materialId !== selected) ||
        new Set(data.map(({ id }) => id)).size !== data.length) {
      throw new Error("Catalog returned unrelated or duplicate variants");
    }
    return data.some(({ status }) => status === "ACTIVE") ? template : undefined;
  }));
  return {
    matches: results.flatMap((result) => result.status === "fulfilled" && result.value ? [result.value] : []),
    uncheckedCount: results.filter((result) => result.status === "rejected").length,
  };
}

export async function readPublicRingVariants(templateId: string, read: ReadPublicApi) {
  const id = uuid.parse(templateId);
  const { data } = variantsForMaterialSchema.parse(await read(`/catalog/templates/${id}/variants`));
  if (data.some((variant) => variant.ringTemplateId !== id) || new Set(data.map((variant) => variant.id)).size !== data.length) {
    throw new Error("Catalog returned unrelated or duplicate variants");
  }
  return data.filter(({ status }) => status === "ACTIVE");
}

export async function listPublicRingTemplates(read: ReadPublicApi): Promise<PublicRingTemplate[]> {
  const templates = new Map<string, PublicRingTemplate>();
  let totalPages = 1;
  for (let page = 1; page <= totalPages && templates.size < storefrontTemplateCodes.length; page++) {
    const path = `/catalog/templates?page=${page}&limit=${pageSize}`;
    const response = catalogPageSchema.parse(await read(path));
    totalPages = response.meta?.totalPages ?? page;

    for (const entry of response.data) {
      const result = templateSchema.safeParse(entry);
      if (result.success && storefrontTemplateCodes.includes(result.data.templateCode)) {
        templates.set(result.data.templateCode, result.data);
      }
    }
  }

  return storefrontTemplateCodes.flatMap((code) => templates.get(code) ?? []);
}

export async function readPublicRingTemplate(id: string, read: ReadPublicApi): Promise<PublicRingTemplate | undefined> {
  const templateId = publicRingTemplateIdSchema.parse(id).toLowerCase();
  const { data } = catalogDetailSchema.parse(await read(`/catalog/templates/${templateId}`));
  if (data.id.toLowerCase() !== templateId) throw new Error("Catalog returned a different ring template");
  const { status, templateCode } = data;
  if (status !== "ACTIVE" || !storefrontTemplateCodes.includes(templateCode)) return undefined;
  return { ...data, status };
}

export function publicRingAssetKey(value: string, templateId?: string) {
  const path = value.replace(/^https:\/\/cdn\.memora\.style(?=\/)/, "").replace(/^\//, "");
  if (/^models\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.glb$/i.test(path)) return path;
  const upload = /^templates\/([0-9a-f-]+)\/models\/([0-9a-f-]+)\.glb$/i.exec(path);
  if (upload && uuid.safeParse(upload[1]).success && uuid.safeParse(upload[2]).success &&
      (!templateId || upload[1].toLowerCase() === templateId.toLowerCase())) return path;
}

export async function readPublicRingModel(ring: PublicRingTemplate, read: ReadPublicApi, expectedAssetKey?: string) {
  const template = templateSchema.safeParse(ring).data;
  if (!template || !storefrontTemplateCodes.includes(template.templateCode)) return undefined;

  const templateId = template.id.toLowerCase();
  const response = catalogRingModelSchema.safeParse(await read(`/catalog/templates/${templateId}/3d-assets`)).data;
  if (!response || response.data.templateId.toLowerCase() !== templateId) return undefined;

  const url = new URL(response.data.glbUrl);
  const assetKey = publicRingAssetKey(url.pathname, templateId);
  if (url.origin !== "https://cdn.memora.style" || url.username || url.password || !assetKey) return undefined;
  if (expectedAssetKey !== undefined) {
    const expected = publicRingAssetKey(expectedAssetKey, templateId);
    const reported = response.data.model3dAssetKey;
    // Released records can omit model3dAssetKey. The CDN path still identifies the exact catalog object.
    if (!expected || url.search || url.hash || assetKey !== expected ||
        (reported && publicRingAssetKey(reported, templateId) !== expected)) return undefined;
  }
  const gemstoneAnchorMetadata = readGemstoneAnchorMetadata(response.data.anchors);
  return { modelUrl: url.href, gemstoneAnchors: gemstoneAnchorMetadata.anchors,
    mappingVersion: response.data.mappingVersion, gemstoneAnchorMetadata,
    engravingAnchor: readEngravingAnchor(response.data.anchors, template.engraveSurfaceType) };
}

export async function readPublicRingModelUrl(ring: PublicRingTemplate, read: ReadPublicApi, expectedAssetKey?: string): Promise<string | undefined> {
  return (await readPublicRingModel(ring, read, expectedAssetKey))?.modelUrl;
}

export async function readPublicRingSpecifications(
  id: string, read: ReadPublicApi, preferredMaterialCode?: PublicCatalogMaterial["materialCode"],
  options?: { includeRequiredGemstones?: boolean },
) {
  const { materials, packages, slots, estimateConfigurations, preferredEstimateVariantId, standardStones, gemstoneCompatibility } =
    await readPublicRingCatalogDetails(id, read, preferredMaterialCode, options);
  const estimateVariants: PublicRingEstimateVariant[] = estimateConfigurations.map(
    ({ id, materialId, materialName, standardSize, minSize, maxSize, inStock }) => {
      const materialCode = materials.find((material) => material.id === materialId)?.materialCode;
      return { id, materialName, standardSize, minSize, maxSize, ...(materialCode && { materialCode }),
        ...(inStock !== undefined && { inStock }) };
    },
  );
  return { materials, packages, slots, estimateVariants, preferredEstimateVariantId, standardStones, gemstoneCompatibility };
}

export async function readPublicRingSpecificationView(
  ring: PublicRingTemplate, read: ReadPublicApi, preferredMaterialCode?: PublicCatalogMaterial["materialCode"],
  options?: { includeRequiredGemstones?: boolean },
) {
  const template = templateSchema.safeParse(ring).data;
  if (!template || !storefrontTemplateCodes.includes(template.templateCode)) return { state: "unavailable" as const };
  const templateId = template.id.toLowerCase();
  try {
    const specifications = await readPublicRingSpecifications(templateId, read, preferredMaterialCode, options);
    return { state: "complete" as const, specifications };
  } catch {
    try {
      const { data } = gemstoneSlotsResponseSchema.parse(await read(`/catalog/templates/${templateId}/gemstone-slots`));
      if (data.some(({ ringTemplateId }) => ringTemplateId.toLowerCase() !== templateId) ||
          new Set(data.map(({ slotNumber }) => slotNumber)).size !== data.length) {
        return { state: "unavailable" as const };
      }
      const slots = data
        .map(({ slotNumber, isRequired }) => ({ slotNumber, isRequired }))
        .sort((left, right) => left.slotNumber - right.slotNumber);
      return { state: "slots-only" as const, slots };
    } catch {
      return { state: "unavailable" as const };
    }
  }
}

export async function readPublicRingCatalogDetails(
  id: string, read: ReadPublicApi, preferredMaterialCode?: PublicCatalogMaterial["materialCode"],
  options?: { includeRequiredGemstones?: boolean },
) {
  if (!uuid.safeParse(id).success) throw new Error("Invalid ring template ID");
  const [configuration, resizePolicies] = await Promise.all([
    read(`/catalog/templates/${id}/configuration-options`),
    read(`/catalog/resize-policies?templateId=${id}`)
      .then((response) => resizePoliciesSchema.parse(response).data)
      .catch(() => undefined),
  ]);
  const { data } = specificationsSchema.parse(configuration);
  if (data.templateId !== id) throw new Error("Specifications refer to a different ring template");

  const variants = data.availableVariants.filter((variant) =>
    variant.ringTemplateId === id && variant.status === "ACTIVE");
  const policies = resizePolicies ?? [];
  const resizeByVariant = new Map(policies
    .filter((policy) => policy.templateId === id &&
      policy.minSize <= policy.standardSize && policy.standardSize <= policy.maxSize)
    .map((policy) => [policy.templateVariantId, policy]));
  const storefrontMaterials = data.availableMaterials.filter(
    ({ materialCode, name, status }) => status === "ACTIVE" &&
      (!materialCode || publicCatalogMaterialCodeSchema.safeParse(materialCode).success) &&
      !/\b(?:auto\s*test|test payment)\b/i.test(name),
  );
  const materials = storefrontMaterials.flatMap(({ id, name, materialCode }) => {
    const materialVariants = variants.filter(({ materialId }) => materialId === id);
    if (!materialVariants.length) return [];
    const standardSizes = [...new Set(materialVariants.map(({ standardSize }) => standardSize))]
      .sort((left, right) => left - right);
    const rangesBySize = new Map(materialVariants.flatMap((variant) => {
      const policy = resizeByVariant.get(variant.id);
      if (!policy || policy.standardSize !== variant.standardSize) return [];
      const { standardSize, minSize, maxSize } = policy;
      return [[`${standardSize}-${minSize}-${maxSize}`, { standardSize, minSize, maxSize }] as const];
    }));
    const code = publicCatalogMaterialCodeSchema.safeParse(materialCode).data;
    return [{ id, name, ...(code ? { materialCode: code } : {}), standardSizes, resizeRanges: [...rangesBySize.values()] }];
  });
  const slots = data.gemstoneSlots
    .filter((slot) => slot.ringTemplateId === id)
    .sort((left, right) => left.slotNumber - right.slotNumber);
  const packages = [...new Set(data.allowedPersonalizationPackages)].filter(
    (value): value is PublicRingPackage => publicRingPackageSchema.safeParse(value).success,
  );
  const estimateConfigurations: ResolvedEstimateVariant[] = [];
  if (options?.includeRequiredGemstones || !slots.some((slot) => slot.isRequired)) {
    for (const variant of variants) {
      const { id: variantId, materialId, standardSize } = variant;
      const material = storefrontMaterials.find(({ id }) => id === materialId);
      if (!material || !uuid.safeParse(materialId).success || !uuid.safeParse(variantId).success) continue;
      if (data.availableMaterials.filter(({ id }) => id === materialId).length !== 1 ||
          data.availableVariants.filter(({ id }) => id === variantId).length !== 1 ||
          variants.filter((other) => other.materialId === materialId && other.standardSize === standardSize).length !== 1) {
        continue;
      }

      const matchingPolicies = policies.filter((policy) =>
        policy.templateId === id && policy.templateVariantId === variantId && policy.standardSize === standardSize,
      );
      const policy = matchingPolicies.length === 1 ? matchingPolicies[0] : undefined;
      const range = policy && policy.minSize <= standardSize && standardSize <= policy.maxSize ? policy : undefined;
      estimateConfigurations.push({
        id: variantId,
        materialId,
        materialName: material.name,
        standardSize,
        minSize: range?.minSize ?? standardSize,
        maxSize: range?.maxSize ?? standardSize,
        ...(variant.inStock !== undefined && { inStock: variant.inStock }),
      });
    }
  }

  const preferredMaterials = preferredMaterialCode
    ? data.availableMaterials.filter(({ materialCode }) => materialCode === preferredMaterialCode)
    : [];
  const preferredEstimateVariantId = preferredMaterials.length === 1
    ? estimateConfigurations.find(({ materialId }) => materialId === preferredMaterials[0].id)?.id
    : undefined;

  const raw = z.object({ data: z.unknown() }).parse(configuration).data;
  const gemstoneCompatibility = readGemstoneCompatibility(raw, data.availableVariants.filter((variant) => variant.ringTemplateId === id), slots);
  const standardStones = gemstoneCompatibility.state === "complete"
    ? gemstoneCompatibility.stones.flatMap(({ isCertified, ...stone }) =>
      !isCertified && estimateConfigurations.some(({ id }) => id === stone.variantId) ? [stone] : [])
    : undefined;
  return { materials, packages, slots, estimateConfigurations, preferredEstimateVariantId, standardStones, gemstoneCompatibility,
    resizePoliciesAvailable: resizePolicies !== undefined };
}
