import { z } from "zod";

const color = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const theme = z.object({
  primaryColor: color, backgroundColor: color, textColor: color,
  frameStyle: z.enum(["NONE", "ROUNDED", "POLAROID", "ORNATE"]).default("NONE"),
});
const assetUrl = z.string().transform((value) => {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password) return value;
  } catch {
    return undefined;
  }
}).nullish().catch(undefined);
const templateVersion = z.int().positive().max(2147483647);
export const memoryTemplate = z.object({
  id: z.uuid(), name: z.string().trim().min(1).max(100), theme,
  code: z.string().max(64).optional(), backgroundUrl: assetUrl,
  kitTemplateId: z.string().regex(/^[a-z0-9-]{2,64}$/).nullish(),
  templateVersion: templateVersion.optional(), signatureVisible: z.boolean().optional(),
});
const memoryTemplateOption = memoryTemplate.extend({
  description: z.string().max(500).nullish(), previewUrl: assetUrl,
  sampleSections: z.array(z.object({
    contentType: z.enum(["TEXT", "IMAGE", "AUDIO", "VIDEO"]),
    title: z.string().max(200).nullish(), placeholderText: z.string().max(2000).nullish(),
    layoutJson: z.string().nullish(),
  })).optional(),
});
export const memoryTemplateList = z.array(memoryTemplateOption);
export const memoryTemplateChange = z.strictObject({
  cardId: z.uuid(), orderId: z.uuid().optional(), templateId: z.uuid().nullable(),
  templateVersion: templateVersion.optional(), signatureVisible: z.boolean().optional(),
}).refine(({ templateId, templateVersion, signatureVisible }) =>
  templateId !== null || (templateVersion === undefined && signatureVisible === undefined));
export const memoryTemplateReceipt = z.object({ template: memoryTemplate.nullable(), signatureVisible: z.boolean().optional() });
export type MemoryTemplate = z.infer<typeof memoryTemplate>;
export type MemoryTemplateOption = z.infer<typeof memoryTemplateOption>;
export const memorySignatureView = z.object({
  kind: z.enum(["FINGERPRINT", "SOUNDWAVE"]), expiresAt: z.int().positive(), draft: z.literal(true).optional(),
});
export const upstreamMemorySignature = z.object({
  kind: memorySignatureView.shape.kind, expiresAt: z.iso.datetime({ offset: true }),
  svgUrl: z.url({ protocol: /^https$/ }).max(2048),
});
export type MemorySignatureView = z.output<typeof memorySignatureView>;
export type MemorySignatureArtwork = z.output<typeof upstreamMemorySignature>;
export const memoryArTarget = z.object({
  imageUrl: z.url({ protocol: /^https$/ }), manifestUrl: z.url({ protocol: /^https$/ }), expiresAt: z.iso.datetime({ offset: true }),
});
