import { z } from "zod";
import { exactOrderDraftIds } from "./order-selection.ts";

export const designStatuses = ["In progress", "Design complete", "Awaiting quote", "Quote ready", "Quote expired", "Design not feasible"] as const;
export function designStatus(stage: DesignProgress["stage"]) {
  switch (stage) {
    case "ready": return "Design complete";
    case "checking":
    case "pricing":
    case "clarify": return "Awaiting quote";
    case "rejected": return "Design not feasible";
    case "quoted": return "Quote ready";
    case "expired": return "Quote expired";
    default: return null;
  }
}

const key = z.string().trim().min(1).max(300);
const identity = z.object({
  designKey: key, updatedAt: z.int().positive(), revision: key,
});
const request = identity.extend({ requestId: key, requestRevision: key });
const breakdown = z.object({
  explanation: z.string().trim().min(1),
  lines: z.array(z.object({ label: key, amount: z.int().nonnegative() })).min(1),
});
const quote = request.extend({ quoteId: key, quoteVersion: z.int().positive(),
  amount: z.int().positive(), expiresAt: z.iso.datetime({ offset: true }) });
export const designProgressSchema = z.discriminatedUnion("stage", [
  identity.extend({ stage: z.literal("ready") }),
  request.extend({ stage: z.enum(["checking", "pricing", "declined"]) }),
  request.extend({ stage: z.enum(["clarify", "rejected"]), message: key }),
  quote.extend({ stage: z.enum(["quoted", "expired"]), breakdown: breakdown.optional() })
    .refine(row => !row.breakdown || row.breakdown.lines.reduce((sum, line) => sum + line.amount, 0) === row.amount),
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

export function decisionFor(row: DesignProgress, decision: string) {
  if (decision !== "request" || row.stage !== "ready") return;
  return { designKey: row.designKey, updatedAt: row.updatedAt, revision: row.revision, decision };
}

export function validResult(previous: DesignProgress, result: DesignProgress) {
  return previous.stage === "ready" && previous.designKey === result.designKey &&
    previous.revision === result.revision && previous.updatedAt === result.updatedAt &&
    (result.stage === "checking" || result.stage === "pricing");
}

export function quoteAction(row: DesignProgress, decision: "add-to-cart" | "buy-now", now: number) {
  if (row.stage !== "quoted" || now >= Date.parse(row.expiresAt)) return;
  const { designKey, updatedAt, revision, quoteId, quoteVersion, amount } = row;
  return { decision, designKey, updatedAt, revision, quoteId, quoteVersion, amount };
}

// The server binds exactly one checkout draft to the displayed quote.
export function quotedDraft(owner: string, action: NonNullable<ReturnType<typeof quoteAction>>, response: unknown) {
  const result = z.object({
    owner: z.literal(owner), draftId: z.uuid(), decision: z.literal(action.decision),
    designKey: z.literal(action.designKey), updatedAt: z.literal(action.updatedAt),
    revision: z.literal(action.revision), quoteId: z.literal(action.quoteId),
    quoteVersion: z.literal(action.quoteVersion), amount: z.literal(action.amount),
  }).strict().safeParse(response);
  return result.data?.draftId;
}
