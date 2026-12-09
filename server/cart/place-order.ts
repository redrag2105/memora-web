import { z } from "zod";
import { cartCheckoutCommand, cartOrderReceipt, checkoutSourcePlan, sharedCheckoutPackage } from "../../lib/catalog/cart-order.ts";
import { publicRingPackageSchema } from "../../lib/catalog/public-catalog.ts";
import { verifyDeliveryAddressReview } from "../account/delivery-address-review.ts";
import { getAccountConfig } from "../account/config.ts";
import { readAccountSessionCookie } from "../account/session.ts";
import { isGuestCartEnabled, isGuestOrdersEnabled } from "../guest/config.ts";
import { readGuestOrderSession } from "../guest/order-session.ts";
import { guestOrdersJson as json, readGuestOrdersBody } from "../guest/orders-http.ts";
import { readGuestSession } from "../guest/session.ts";
import { guestCheckoutBinding, readCheckoutReview } from "./checkout-review.ts";
import { resolveCheckoutNotice } from "./checkout-notice.ts";
import { readCartConflictMessage } from "./stock-conflict.ts";

const upstreamReceipt = z.object({ statusCode: z.literal(201), data: cartOrderReceipt.extend({
  itemsCount: z.int().min(1).max(2), sourcePlanMode: z.union([z.literal("N/A"), checkoutSourcePlan]), currency: z.literal("VND"),
  totalAmount: z.int().nonnegative().optional(),
  items: z.array(z.object({ sourceRingDesignDraftId: z.uuidv4(), personalizationPackage: publicRingPackageSchema })).min(1).max(2),
}) });
const orderFailure = (status: number, code: string, error: string) => json({ code, error }, status);
const uncertain = () => orderFailure(502, "uncertain",
  "We could not confirm whether your order was placed. Retry this same order or check Orders.");

export async function placeCartOrder(request: Request, scope: "guest" | "account", resolveNotice = resolveCheckoutNotice) {
  const config = getAccountConfig();
  if (!config || (scope === "guest" && (!isGuestOrdersEnabled() || !isGuestCartEnabled()))) {
    return orderFailure(404, "disabled", "Order placement is unavailable.");
  }
  const url = new URL(request.url);
  if (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin)) {
    return orderFailure(403, "unverified", "This checkout request could not be verified.");
  }
  const command = cartCheckoutCommand.safeParse(await readGuestOrdersBody(request, 4096)).data;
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
    if (!guest || orderAccess?.kind !== "access" || !orderAccess.checkout ||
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
  const personalized = packages.some((kind) => kind !== "NONE");
  if (personalized && scope !== "account") {
    return orderFailure(403, "account-session", "Sign in before ordering personalized rings.");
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
      method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json", ...credential },
      body: JSON.stringify({ ...details, ...(command.fulfillmentMode === "DELIVERY" && { deliveryAddress: command.delivery.address }),
        requestId, selectedDraftIds, expectedDrafts: versions,
        ...(personalized ? {
          preP1Acknowledgement: command.preP1Acknowledgement,
          ...(command.sourcePlanMode && { sourcePlanMode: command.sourcePlanMode }),
        } : { expectedTotal, confirmFinalQuote: true }) }),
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
      if (conflict.includes("REQUEST_ID_IN_USE")) return uncertain();
      if (conflict === "OUT_OF_STOCK" || conflict.startsWith("OUT_OF_STOCK:")) {
        return orderFailure(409, "out-of-stock", "A selected material or gemstone sold out. Return to your cart to update the selection.");
      }
      if (personalized && conflict.toLowerCase().includes("privacy notice changed")) {
        return orderFailure(409, "notice-changed", "The privacy notice changed. Check your cart again to review the new version.");
      }
      return orderFailure(409, "cart-changed", "A selected ring or its price changed. Refresh the cart and review the current selection.");
    }
    void response.body?.cancel().catch(() => undefined);
    if (response.status === 401 || response.status === 403) {
      return scope === "guest"
        ? orderFailure(response.status, "guest-verification", "Verify this email for the current guest cart before placing an order.")
        : orderFailure(response.status, "account-session", "Your account session could not place this order. Check Orders before signing in again.");
    }
    if ([400, 404, 422].includes(response.status)) {
      return orderFailure(409, "cart-changed", "Your selection could not be placed. Refresh your cart and check the selected rings.");
    }
    if (response.status === 429) return orderFailure(429, "rate-limit", "Wait a moment, then retry this same order.");
    return uncertain();
  } catch {
    return uncertain();
  }
}
