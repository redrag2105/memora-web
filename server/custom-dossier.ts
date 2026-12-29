import "server-only";
import { z } from "zod";
import {
  canReviewCustomQuote, canUseCustomCheckout, customAcceptanceSchema, customAssessmentSchema, customCheckoutEntitlementSchema,
  customCheckoutPlacementSchema, customOrderSchema, customPaymentAttemptSchema, customPaymentCommandSchema,
  customQuoteDecisionSchema, customQuoteSchema, customRequestInputSchema, customRequestReceiptSchema,
  customRequestSubmissionSchema, sameCustomHead, sameCustomQuote, sameCustomRequest, verifiedCustomDeposit, type CustomRequestInput,
} from "@/lib/catalog/custom-dossier";

const dossierSchema = z.strictObject({
  request: customRequestReceiptSchema, assessment: customAssessmentSchema.optional(),
  requestHistory: z.array(customRequestReceiptSchema).max(60).optional(),
  quotes: z.array(customQuoteSchema).max(60), acceptance: customAcceptanceSchema.optional(),
  checkout: customCheckoutEntitlementSchema.optional(),
});
type Dossier = z.infer<typeof dossierSchema>;
type Decision = z.infer<typeof customQuoteDecisionSchema>;
type Entitlement = z.infer<typeof customCheckoutEntitlementSchema>;
type Placement = z.infer<typeof customCheckoutPlacementSchema>;
type Order = z.infer<typeof customOrderSchema>;
type Payment = z.infer<typeof customPaymentAttemptSchema>;

// Future implementations resolve the owner from a verified account session.
// The provider must authorize writes and own durable head checks and idempotency.
type CustomAuthority = {
  submit: (owner: string, input: CustomRequestInput) => Promise<unknown>;
  read: (owner: string, requestId: string) => Promise<unknown>;
  decide: (owner: string, decision: Decision) => Promise<unknown>;
  checkout: (owner: string, entitlementId: string) => Promise<unknown>;
  place: (owner: string, request: Placement) => Promise<unknown>;
  startPayment: (owner: string, request: z.infer<typeof customPaymentCommandSchema>) => Promise<unknown>;
  reconcileDeposit: (owner: string, orderId: string) => Promise<unknown>;
};
type Result<T> = { state: "available"; data: T } | { state: "unavailable" | "denied" | "invalid" | "recheck" };

function readDossier(response: unknown, owner: string, requestId: string): Dossier | undefined {
  const value = dossierSchema.safeParse(response).data;
  if (!value || value.request.binding.ownerScope !== owner || value.request.binding.requestId !== requestId) return;
  const history = value.requestHistory ?? [];
  if (history.some(({ binding }) => binding.ownerScope !== owner || binding.requestId !== requestId ||
      binding.revision.designId !== value.request.binding.revision.designId)) return;
  const revisions = [value.request, ...history];
  if (value.assessment && !sameCustomRequest(value.request.binding, value.assessment.binding) ||
      value.quotes.some(({ binding }) => !revisions.some((record) => sameCustomRequest(record.binding, binding)))) return;
  const acceptance = value.acceptance;
  if (acceptance && (!sameCustomRequest(value.request.binding, acceptance.binding) ||
      !value.quotes.some((quote) => sameCustomQuote(quote.binding, acceptance.binding)))) return;
  if (value.checkout && (!value.acceptance || !sameCustomQuote(value.checkout.binding, value.acceptance.binding) ||
      value.checkout.acceptanceId !== value.acceptance.acceptanceId)) return;
  return value;
}

const checkoutRead = z.strictObject({ quote: customQuoteSchema, acceptance: customAcceptanceSchema, entitlement: customCheckoutEntitlementSchema });

async function readCheckout(authority: CustomAuthority, owner: string, entitlementId: string) {
  const read = checkoutRead.safeParse(await authority.checkout(owner, entitlementId)).data;
  if (read && read.entitlement.binding.ownerScope === owner && read.entitlement.entitlementId === entitlementId &&
      canUseCustomCheckout(read.quote, read.acceptance, read.entitlement, Date.now())) return read;
}

export function createCustomDossierAdapter(authority?: CustomAuthority) {
  return {
    canSubmit: Boolean(authority),
    async submit(owner: string | undefined, input: unknown): Promise<Result<z.infer<typeof customRequestSubmissionSchema>>> {
      if (!authority) return { state: "unavailable" };
      if (!owner) return { state: "denied" };
      const command = customRequestInputSchema.safeParse(input).data;
      if (!command || command.head.ownerScope !== owner) return { state: "invalid" };
      try {
        const response = await authority.submit(owner, command);
        const submission = customRequestSubmissionSchema.safeParse(response).data;
        const receipt = submission?.receipt ?? customRequestReceiptSchema.safeParse(response).data;
        if (receipt && sameCustomHead(receipt.binding, command.head) && JSON.stringify(receipt.design) === JSON.stringify(command)) {
          return { state: "available", data: { receipt, trackingOrderId: submission?.trackingOrderId } };
        }
      } catch { /* Reconcile using the same idempotency key and authoritative readback. */ }
      return { state: "recheck" };
    },
    async read(owner: string | undefined, requestId: string): Promise<Result<Dossier>> {
      if (!authority) return { state: "unavailable" };
      if (!owner) return { state: "denied" };
      try {
        const data = readDossier(await authority.read(owner, requestId), owner, requestId);
        return data ? { state: "available", data } : { state: "recheck" };
      } catch { return { state: "recheck" }; }
    },
    async decide(owner: string | undefined, input: unknown): Promise<Result<Dossier>> {
      if (!authority) return { state: "unavailable" };
      if (!owner) return { state: "denied" };
      const decision = customQuoteDecisionSchema.safeParse(input).data;
      if (!decision || decision.binding.ownerScope !== owner) return { state: "invalid" };
      try {
        const current = readDossier(await authority.read(owner, decision.binding.requestId), owner, decision.binding.requestId);
        const latest = current?.quotes.filter(({ binding }) => sameCustomRequest(binding, current.request.binding))
          .sort((older, newer) => newer.issuedAt - older.issuedAt)[0];
        if (!current || !latest || !sameCustomQuote(latest.binding, decision.binding)) return { state: "recheck" };
        if (decision.action === "accept" && current.acceptance &&
            current.acceptance.idempotencyKey === decision.idempotencyKey && sameCustomQuote(current.acceptance.binding, decision.binding)) {
          return { state: "available", data: current };
        }
        if (decision.action === "accept" && (!current.assessment || !canReviewCustomQuote(current.request, current.assessment, latest, Date.now()))) {
          return { state: "recheck" };
        }
        const data = readDossier(await authority.decide(owner, decision), owner, decision.binding.requestId);
        if (!data || !sameCustomRequest(data.request.binding, decision.binding)) return { state: "recheck" };
        if (decision.action === "accept" && (!data.acceptance || !sameCustomQuote(data.acceptance.binding, decision.binding) ||
          data.acceptance.idempotencyKey !== decision.idempotencyKey)) return { state: "recheck" };
        return { state: "available", data };
      } catch { return { state: "recheck" }; }
    },
    async checkout(owner: string | undefined, entitlementId: string): Promise<Result<Entitlement>> {
      if (!authority) return { state: "unavailable" };
      if (!owner) return { state: "denied" };
      try {
        const read = await readCheckout(authority, owner, entitlementId);
        if (read) return { state: "available", data: read.entitlement };
      } catch { /* The same server must resolve its current entitlement on retry. */ }
      return { state: "recheck" };
    },
    async place(owner: string | undefined, input: unknown): Promise<Result<Order>> {
      if (!authority) return { state: "unavailable" };
      if (!owner) return { state: "denied" };
      const command = customCheckoutPlacementSchema.safeParse(input).data;
      if (!command || command.binding.ownerScope !== owner) return { state: "invalid" };
      try {
        const checkout = await readCheckout(authority, owner, command.entitlementId);
        if (!checkout || !sameCustomQuote(command.binding, checkout.entitlement.binding)) return { state: "recheck" };
        const order = customOrderSchema.safeParse(await authority.place(owner, command)).data;
        if (order && sameCustomQuote(order.binding, command.binding) && order.idempotencyKey === command.idempotencyKey &&
            order.entitlementId === checkout.entitlement.entitlementId && order.receiving === command.receiving.kind &&
            order.contactVerificationRef === command.contact.phoneVerificationRef && order.policyVersion === checkout.quote.policy.version &&
            order.currency === checkout.quote.currency && order.netMerchandise === checkout.quote.netMerchandise &&
            JSON.stringify(order.blank) === JSON.stringify(checkout.quote.blank)) return { state: "available", data: order };
      } catch { /* A retry must keep the same order command and idempotency key. */ }
      return { state: "recheck" };
    },
    async startPayment(owner: string | undefined, input: unknown): Promise<Result<Payment>> {
      if (!authority) return { state: "unavailable" };
      if (!owner) return { state: "denied" };
      const command = customPaymentCommandSchema.safeParse(input).data;
      if (!command || command.binding.ownerScope !== owner) return { state: "invalid" };
      try {
        const read = z.strictObject({ order: customOrderSchema, attempt: customPaymentAttemptSchema })
          .safeParse(await authority.startPayment(owner, command)).data;
        if (read && read.order.orderId === command.orderId && read.attempt.orderId === read.order.orderId &&
            sameCustomQuote(read.order.binding, command.binding) && sameCustomQuote(read.order.binding, read.attempt.binding) &&
            read.attempt.idempotencyKey === command.idempotencyKey && read.attempt.currency === read.order.currency &&
            read.attempt.amount === read.order.deposit) return { state: "available", data: read.attempt };
      } catch { /* Read the authoritative attempt before creating another one. */ }
      return { state: "recheck" };
    },
    async reconcile(owner: string | undefined, orderId: string): Promise<Result<NonNullable<ReturnType<typeof verifiedCustomDeposit>>>> {
      if (!authority) return { state: "unavailable" };
      if (!owner) return { state: "denied" };
      try {
        const read = z.strictObject({ order: customOrderSchema, attempt: customPaymentAttemptSchema, receipt: z.unknown() })
          .safeParse(await authority.reconcileDeposit(owner, orderId)).data;
        if (read?.order.orderId === orderId && read.order.binding.ownerScope === owner) {
          const deposit = verifiedCustomDeposit(read.order, read.attempt, read.receipt);
          if (deposit) return { state: "available", data: deposit };
        }
      } catch { /* No success without the exact matching payment receipt. */ }
      return { state: "recheck" };
    },
  };
}

export const customDossierAdapter = createCustomDossierAdapter();
