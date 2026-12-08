import { z } from "zod";

export const consultationConversationLimit = 20;
export const consultationMessageLimit = 30;
export const consultationQuestionMax = 2000;
const date = z.iso.datetime({ offset: true });
export const consultationId = z.uuid().transform((value) => value.toLowerCase());
export const consultationCursor = z.string().min(1).max(300);
const conversationSchema = z.object({
  id: consultationId,
  title: z.string().max(200).nullable(),
  status: z.enum(["ACTIVE", "CLOSED"]),
  startedAt: date,
  lastMessageAt: date.nullable(),
});
const messageSchema = z.object({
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
  }),
]);
