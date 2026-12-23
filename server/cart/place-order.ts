import { z } from "zod";
import { multiRingCheckoutEnabled } from "./multi-ring-capability.ts";
import { multiRingCheckoutUnavailable, orderSelectionLimit, orderSourceCapabilityIssue } from "../../lib/catalog/order-selection.ts";
import { cartCheckoutCommand, cartOrderReceipt, checkoutSourcePlan, sharedCheckoutPackage } from "../../lib/catalog/cart-order.ts";
import { checkoutValidationResponse, readActiveCart } from "../../lib/catalog/account-cart.ts";
import { readCartCheckoutQuote } from "../../lib/catalog/cart-checkout-quote.ts";
import { publicRingPackageSchema } from "../../lib/catalog/public-catalog.ts";
import { verifyDeliveryAddressReview } from "../account/delivery-address-review.ts";
import { getAccountConfig } from "../account/config.ts";
import { readAccountSessionCookie } from "../account/session.ts";
import { isGuestCartEnabled, isGuestOrdersEnabled } from "../guest/config.ts";
import { readGuestOrderSession } from "../guest/order-session.ts";
import { guestOrdersJson as json, readGuestOrdersBody } from "../guest/orders-http.ts";
import { readGuestSession } from "../guest/session.ts";
import { guestCheckoutBinding, issueCheckoutReview, readCheckoutReview, type CheckoutReview } from "./checkout-review.ts";
import { resolveCheckoutNotice } from "./checkout-notice.ts";
import { readCartConflictMessage } from "./stock-conflict.ts";
import { guestOrderSyncRequired, guestOrderSyncRequiredMessage } from "../../lib/guest-order-sync.ts";
import { trustedGatewayHeaders } from "../trusted-client-ip.ts";
import { collectionAccessFailure, readCollectionGatewayReason } from "../account/customer-collection-access.ts";
import { customerIdentityRequired } from "../../lib/account-orders.ts";

const upstreamReceipt = z.object({ statusCode: z.literal(201), data: cartOrderReceipt.extend({
  itemsCount: z.int().min(1).max(orderSelectionLimit), sourcePlanMode: z.union([z.literal("N/A"), checkoutSourcePlan]), currency: z.literal("VND"),
  totalAmount: z.int().nonnegative().optional(),
  items: z.array(z.object({ sourceRingDesignDraftId: z.uuidv4(), personalizationPackage: publicRingPackageSchema })).min(1).max(orderSelectionLimit),
}) });
const orderFailure = (status: number, code: string, error: string) => json({ code, error }, status);
const uncertain = () => orderFailure(502, "uncertain",
  "We could not confirm whether your order was placed. Retry this same order or check Orders.");
const changed = () => orderFailure(409, "cart-changed", "A selected ring or its price changed. Refresh the cart and review the current selection.");
const stock = () => orderFailure(409, "out-of-stock", "A selected material or gemstone sold out. Return to your cart to update the selection.");

async function revalidateCheckoutPrice(request: Request, baseUrl: string, secret: Buffer, scope: "guest" | "account", token: string,
  review: CheckoutReview) {
  const unavailable = () => orderFailure(409, "cart-changed", "The price changed and could not be confirmed. Return to your cart to check the current estimate.");
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]);
  const headers = { Accept: "application/json", ...await trustedGatewayHeaders(request.headers),
    ...(scope === "guest" ? { "X-Guest-Session": token } : { Authorization: `Bearer ${token}` }) };
  const options = { cache: "no-store", credentials: "omit", redirect: "error", signal } as const;
  const selectedDraftIds = review.expectedDrafts.map(({ draftId }) => draftId);
  const readSelection = async () => {
    const response = await fetch(`${baseUrl}/cart`, { ...options, headers });
    if (response.status !== 200) {
      void response.body?.cancel().catch(() => undefined);
      throw new Error("Cart unavailable");
    }
    const cart = readActiveCart(await response.json());
    const items = review.expectedDrafts.flatMap(({ draftId, updatedAt, personalizationPackage }) => cart.items.filter((item) =>
      item.draftId === draftId && item.updatedAt === updatedAt && item.personalizationPackage === personalizationPackage));
    return { id: cart.id, items };
  };
  try {
    const before = await readSelection();
    if (before.items.length !== selectedDraftIds.length) return changed();
    const response = await fetch(`${baseUrl}/cart/validate-checkout`, {
      ...options, method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ selectedDraftIds }),
    });
    if (response.status !== 200) {
      void response.body?.cancel().catch(() => undefined);
      return unavailable();
    }
    const result: unknown = await response.json();
    const { isValid, issues, totalEstimatedPrice } = checkoutValidationResponse.parse(result).data;
    if (issues.some(({ code, draftId }) => code === "OUT_OF_STOCK" && selectedDraftIds.includes(draftId))) return stock();
    if (isValid === Boolean(issues.length) || issues.some(({ code, draftId }) => code !== "PRICE_CHANGED" || !selectedDraftIds.includes(draftId))) {
      return changed();
    }
    const after = await readSelection();
    if (after.id !== before.id || after.items.length !== selectedDraftIds.length ||
        after.items.some((item, index) => item.estimatedPrice !== before.items[index].estimatedPrice)) return changed();
    const updateDraftIds = new Set(issues.map(({ draftId }) => draftId));
    if (updateDraftIds.size !== issues.length) return changed();
    const allNone = after.items.every(({ personalizationPackage }) => personalizationPackage === "NONE");
    const checkoutQuote = readCartCheckoutQuote(result, after.items, allNone, updateDraftIds);
    if (!checkoutQuote || checkoutQuote.finalTotal !== totalEstimatedPrice + checkoutQuote.deliveryAmount) return unavailable();
    if (!isValid) return json({ code: "price-changed", error: "Save the updated estimate for each affected ring before placing your order.",
      priceReview: { currentTotal: checkoutQuote.finalTotal, updateDraftIds: [...updateDraftIds] } }, 409);
    const checkoutTicket = issueCheckoutReview(checkoutQuote, after.items, { scope, token }, secret,
      Date.now(), review.noticeVersion ? { version: review.noticeVersion } : undefined);
    if (!checkoutTicket) return unavailable();
    return json({ code: "price-changed", error: "The price changed. Review the updated total before placing your order.",
      priceReview: { checkoutTicket, checkoutQuote } }, 409);
  } catch {
    return unavailable();
  }
}

export async function placeCartOrder(request: Request, scope: "guest" | "account", resolveNotice = resolveCheckoutNotice) {
  const config = getAccountConfig();
  if (!config || (scope === "guest" && (!isGuestOrdersEnabled() || !isGuestCartEnabled()))) {
    return orderFailure(404, "disabled", "Order placement is unavailable.");
  }
  const url = new URL(request.url);
  if (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin)) {
    return orderFailure(403, "unverified", "This checkout request could not be verified.");
  }
  const command = cartCheckoutCommand.safeParse(await readGuestOrdersBody(request, 16_384)).data;
  if (!command) return orderFailure(400, "invalid", "Check the recipient and fulfillment details.");
  const cookies = request.headers.get("Cookie");
  let actorToken: string;
  let credential: Record<string, string>;
  if (scope === "account") {
    const session = readAccountSessionCookie(cookies, config.secret);
    if (!session || session.accessExpiresAt <= Date.now()) {
      return orderFailure(401, "account-session", "Your session ended. Sign in again and check Orders before retrying.");
    }
    actorToken = session.accessToken;
    credential = { Authorization: `Bearer ${actorToken}` };
  } else {
    const guest = readGuestSession(cookies, config.secret);
    const orderAccess = readGuestOrderSession(cookies, config.secret);
    if (!guest) {
      return orderFailure(401, "guest-session", "Your guest checkout session ended. Return to your cart to review your rings.");
    }
    if (orderAccess?.kind !== "access" || !orderAccess.checkout ||
        orderAccess.checkout.binding !== guestCheckoutBinding(guest.token, config.secret) ||
        orderAccess.checkout.email !== command.recipientEmail) {
      return orderFailure(401, "guest-verification", "Verify this email for the current guest cart before placing an order.");
    }
    actorToken = guest.token;
    credential = { "X-Guest-Access": orderAccess.credential };
  }

  const review = readCheckoutReview(command.checkoutTicket, { scope, token: actorToken }, config.secret);
  if (!review) return orderFailure(409, "review-expired", "Your checkout review no longer matches this session. Check Orders before reviewing your cart again.");
  const packages = review.expectedDrafts.map(({ personalizationPackage }) => personalizationPackage);
  const sourceIssue = orderSourceCapabilityIssue(packages);
  if (sourceIssue) return orderFailure(422, "source-capability", sourceIssue);
  if (packages.length > 2 && !multiRingCheckoutEnabled()) return orderFailure(422, "multi-ring-unavailable", multiRingCheckoutUnavailable);
  const personalized = packages.some((kind) => kind !== "NONE");
  if (personalized && scope !== "account") {
    return orderFailure(403, "guest-personalization", "Guest ordering for this personalization is currently unavailable.");
  }
  const needsSourcePlan = Boolean(sharedCheckoutPackage(packages));
  if (needsSourcePlan !== Boolean(command.sourcePlanMode)) {
    return orderFailure(400, "invalid-source-plan", "Choose how the selected rings will be personalized.");
  }
  if (review.noticeVersion) {
    const notice = resolveNotice(review.noticeVersion);
    if (!notice ||
        command.preP1Acknowledgement?.noticeVersion !== review.noticeVersion) {
      return orderFailure(409, "notice-changed", "Review and acknowledge the current privacy notice and first-deposit terms.");
    }
  } else if (command.preP1Acknowledgement) {
    return orderFailure(400, "invalid", "Review the current checkout selection.");
  }
  const { recipientName, recipientPhone, recipientEmail, fulfillmentMode } = command;
  const details = { recipientName, recipientPhone, recipientEmail, fulfillmentMode };
  if (command.fulfillmentMode === "DELIVERY") {
    const { review: addressReview, ...place } = command.delivery;
    if (!verifyDeliveryAddressReview(config.secret, `checkout-${scope}`, actorToken, addressReview, place)) {
      return orderFailure(409, "delivery-review", "Select and confirm the current delivery address again.");
    }
  }
  const { requestId, expectedDrafts, expectedTotal } = review;
  const selectedDraftIds = expectedDrafts.map(({ draftId }) => draftId);
  const versions = expectedDrafts.map(({ draftId, updatedAt }) => ({ draftId, updatedAt }));
  try {
    const response = await fetch(`${config.baseUrl}/orders`, {
      method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json", ...credential, ...await trustedGatewayHeaders(request.headers) },
      body: JSON.stringify({ ...details, ...(command.fulfillmentMode === "DELIVERY" && { deliveryAddress: command.delivery.address }),
        requestId, selectedDraftIds, expectedDrafts: versions, expectedTotal,
        ...(personalized ? {
          preP1Acknowledgement: command.preP1Acknowledgement,
          ...(command.sourcePlanMode && { sourcePlanMode: command.sourcePlanMode }),
        } : { confirmFinalQuote: true }) }),
      credentials: "omit", redirect: "error", cache: "no-store", signal: AbortSignal.any([request.signal, AbortSignal.timeout(18_000)]),
    });
    if (response.status === 201) {
      const { data } = upstreamReceipt.parse(await response.json());
      const converted = new Map(data.items.map(({ sourceRingDesignDraftId, personalizationPackage }) =>
        [sourceRingDesignDraftId, personalizationPackage]));
      if (data.orderId !== requestId || data.itemsCount !== selectedDraftIds.length || converted.size !== selectedDraftIds.length ||
          data.items.length !== selectedDraftIds.length || data.sourcePlanMode !== (command.sourcePlanMode ?? "N/A") ||
          (personalized && data.totalAmount !== expectedTotal) ||
          expectedDrafts.some(({ draftId, personalizationPackage }) => converted.get(draftId) !== personalizationPackage)) return uncertain();
      return json(cartOrderReceipt.parse(data), 201);
    }
    if (response.status === 409) {
      const conflict = await readCartConflictMessage(response);
      if (scope === "account" && conflict === guestOrderSyncRequired) return orderFailure(409, guestOrderSyncRequired, guestOrderSyncRequiredMessage);
      if (conflict.includes("REQUEST_ID_IN_USE")) return uncertain();
      if (conflict === "OUT_OF_STOCK" || conflict.startsWith("OUT_OF_STOCK:")) {
        return stock();
      }
      if (personalized && conflict.toLowerCase().includes("privacy notice changed")) {
        return orderFailure(409, "notice-changed", "The privacy notice changed. Check your cart again to review the new version.");
      }
      if (/^PRICE_CHANGED:\d+(?:\.\d+)?$/.test(conflict) ||
          selectedDraftIds.some((draftId) => conflict.startsWith(`The price for draft ${draftId} changed.`))) {
        return revalidateCheckoutPrice(request, config.baseUrl, config.secret, scope, actorToken, review);
      }
      return changed();
    }
    if ([400, 404, 422].includes(response.status)) {
      const reason = readCollectionGatewayReason(response.status, await response.json().catch(() => null));
      if (scope === "account" && reason) {
        const access = await collectionAccessFailure(response.status, reason, async () => {
          try {
            const identity = await fetch(`${config.baseUrl}/identities/me`, {
              headers: { Accept: "application/json", ...credential, ...await trustedGatewayHeaders(request.headers) },
              cache: "no-store", credentials: "omit", redirect: "error",
              signal: AbortSignal.any([request.signal, AbortSignal.timeout(5_000)]),
            });
            if (!identity.ok) { void identity.body?.cancel().catch(() => undefined); return; }
            return await identity.json();
          } catch { return; }
        });
        if (access.code === guestOrderSyncRequired) return orderFailure(access.status, access.code, guestOrderSyncRequiredMessage);
        if (access.code === customerIdentityRequired) return orderFailure(access.status, access.code,
          "Your account setup is incomplete. Check account access in Orders before trying again.");
        return orderFailure(503, "account-access-unavailable", "We could not check your account access. Try again in a moment.");
      }
      return orderFailure(422, "order-rejected", "The order service rejected this request. Check your delivery and recipient details or review the selected rings.");
    }
    void response.body?.cancel().catch(() => undefined);
    if (response.status === 401 || response.status === 403) {
      return scope === "guest"
        ? orderFailure(response.status, "guest-verification", "Verify this email for the current guest cart before placing an order.")
        : orderFailure(response.status, "account-session", "Your account session could not place this order. Check Orders before signing in again.");
    }
    if (response.status === 429) return orderFailure(429, "rate-limit", "Wait a moment, then retry this same order.");
    return uncertain();
  } catch {
    return uncertain();
  }
}
