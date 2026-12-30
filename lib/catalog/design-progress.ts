import { z } from "zod";
import { exactOrderDraftIds } from "./order-selection.ts";

export const commerceLabels = {
  ready: "Ready for quote", checking: "Under review", pricing: "Awaiting quote",
  clarify: "More information needed", declined: "Quote declined", rejected: "Design not feasible",
  quoted: "Quote ready", expired: "Quote expired", accepted: "Ready for checkout",
} as const;
export type DesignStage = keyof typeof commerceLabels;

const key = z.string().trim().min(1).max(300);
const identity = z.object({
  designKey: key, updatedAt: z.int().positive(), revision: key,
});
const request = identity.extend({ requestId: key, requestRevision: key });
const quote = request.extend({ quoteId: key, quoteVersion: z.int().positive(),
  amount: z.int().positive(), expiresAt: z.iso.datetime({ offset: true }) });
export const designProgressSchema = z.discriminatedUnion("stage", [
  identity.extend({ stage: z.literal("ready") }),
  request.extend({ stage: z.enum(["checking", "pricing", "declined"]) }),
  request.extend({ stage: z.enum(["clarify", "rejected"]), message: key }),
  quote.extend({ stage: z.enum(["quoted", "expired"]) }),
  quote.extend({ stage: z.literal("accepted"), checkoutRings: z.array(z.uuid()).refine(ids => exactOrderDraftIds(ids).length > 0) }),
]);
export type DesignProgress = z.infer<typeof designProgressSchema>;
export const designProgressList = z.object({ owner: key, items: z.array(designProgressSchema) });

export function effectiveProgress(progress: DesignProgress, now: number): DesignProgress {
  if ("expiresAt" in progress && now >= Date.parse(progress.expiresAt)) return { ...progress, stage: "expired" };
  return progress;
}

export function matchProgress(list: z.infer<typeof designProgressList> | undefined, owner: string, designKey: string, updatedAt: number) {
  if (list?.owner !== owner) return;
  const matches = list.items.filter(row => row.designKey === designKey && row.updatedAt === updatedAt);
  if (matches.length === 1) return matches[0];
}

export type DesignDecision = "request" | "accept" | "decline" | "renew" | "reply";
export const actions: Record<DesignDecision, string> = {
  request: "Request a quote", accept: "Accept & check out", decline: "Decline quote",
  renew: "Request updated price", reply: "Send reply",
};
export function decisionFor(row: DesignProgress, decision: DesignDecision, message: string, now: number) {
  const { stage } = effectiveProgress(row, now);
  if (decision === "request" ? stage !== "ready" :
      decision === "renew" ? stage !== "expired" :
      decision === "reply" ? stage !== "clarify" || !message.trim() || message.length > 500 :
      stage !== "quoted") return;
  return { designKey: row.designKey, updatedAt: row.updatedAt, revision: row.revision, decision,
    ...("requestId" in row && { requestId: row.requestId, requestRevision: row.requestRevision }),
    ...("quoteId" in row && { quoteId: row.quoteId, quoteVersion: row.quoteVersion }),
    ...(decision === "reply" && { message: message.trim() }) };
}

export function validResult(previous: DesignProgress, result: DesignProgress, decision: DesignDecision) {
  if (previous.designKey !== result.designKey || previous.revision !== result.revision || previous.updatedAt !== result.updatedAt) return false;
  if ("requestId" in previous && (!("requestId" in result) || result.requestId !== previous.requestId ||
    result.requestRevision !== previous.requestRevision)) return false;
  if (decision === "accept") return "quoteId" in previous && result.stage === "accepted" &&
    result.quoteId === previous.quoteId && result.quoteVersion === previous.quoteVersion && result.amount === previous.amount &&
    previous.expiresAt === result.expiresAt && Date.parse(result.expiresAt) > Date.now();
  if (decision === "decline") return result.stage === "declined";
  return result.stage === "checking" || result.stage === "pricing";
}
