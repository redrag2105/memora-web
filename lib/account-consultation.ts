import { z } from "zod";
import { storefrontTemplateCodeSchema } from "./catalog/public-catalog.ts";

export const consultationConversationLimit = 20;
export const consultationMessageLimit = 30;
export const consultationQuestionMax = 2000;
const date = z.iso.datetime({ offset: true });
export const consultationId = z.uuid().transform((value) => value.toLowerCase());
export const consultationCursor = z.string().min(1).max(300);
const label = z.string().trim().min(1).max(250);
const estimate = z.int().min(0).max(Number.MAX_SAFE_INTEGER);
const safeItems = <T extends z.ZodType>(schema: T, limit: number) => z.array(z.unknown())
  .transform((items) => {
    const valid = items.slice(0, limit).flatMap((item) => {
      const parsed = schema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
    return valid.length ? valid : undefined;
  }).optional().catch(undefined);

export const consultationActionCode = z.enum([
  "BROWSE_CATALOG", "CONFIGURE_RING", "VIEW_ORDERS", "CREATE_AFTER_SALES_CLAIM", "VIEW_CLAIMS", "CONTACT_STORE", "SIGN_IN",
]);
const action = z.object({ type: z.literal("LINK"), code: consultationActionCode, label });
const reference = z.object({ title: label, documentType: label });
const candidate = z.object({
  templateId: consultationId,
  code: storefrontTemplateCodeSchema,
  name: label,
  priceFromVnd: estimate.optional().catch(undefined),
  currency: z.literal("VND").optional().catch(undefined),
  priceFromVariantId: consultationId.optional().catch(undefined),
  priceFromMaterial: label.optional().catch(undefined),
  materials: safeItems(label, 8),
  personalizationPackages: safeItems(z.enum(["NONE", "FINGERPRINT", "SOUNDWAVE"]), 3),
  availability: z.enum(["READY", "MADE_TO_ORDER"]).optional().catch(undefined),
  materialPrices: safeItems(z.object({ name: label, priceFromVnd: estimate }), 8),
  gemstoneTypes: safeItems(label, 10),
});
const details = {
  intent: label.optional().catch(undefined),
  actions: safeItems(action, 7),
  references: safeItems(reference, 12),
  productCandidates: safeItems(candidate, 4),
};
export type ConsultationCandidate = z.output<typeof candidate>;
export type ConsultationActionCode = z.output<typeof consultationActionCode>;

const conversationSchema = z.object({
  id: consultationId,
  title: z.string().max(200).nullable(),
  status: z.enum(["ACTIVE", "CLOSED"]),
  startedAt: date,
  lastMessageAt: date.nullable(),
});
const messageSchema = z.object({
  ...details,
  id: consultationId,
  role: z.enum(["USER", "ASSISTANT"]),
  content: z.string().max(32_768),
  clarifyingQuestion: z.string().max(4096).nullable(),
  createdAt: date,
});
export const consultationConversations = z.object({
  items: z.array(conversationSchema).max(consultationConversationLimit),
  nextCursor: consultationCursor.nullable(),
});
export const consultationMessages = z.object({
  items: z.array(messageSchema).max(consultationMessageLimit),
  nextCursor: consultationCursor.nullable(),
});
export const consultationCreated = z.object({ conversationId: consultationId, startedAt: date });
export const consultationAnswer = z.object({
  ...details,
  messageId: consultationId,
  answer: z.string().max(32_768),
  answered: z.boolean(),
  clarifyingQuestion: z.string().max(4096).nullable(),
});
export const consultationWrite = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create") }),
  z.strictObject({
    action: z.literal("send"),
    conversationId: consultationId,
    question: z.string().trim().min(1).max(consultationQuestionMax),
    templateId: consultationId.optional(),
  }),
]);
