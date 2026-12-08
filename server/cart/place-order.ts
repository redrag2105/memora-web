import { z } from "zod";
import { cartCheckoutCommand, cartOrderReceipt } from "../../lib/catalog/cart-order.ts";
import { verifyDeliveryAddressReview } from "../account/delivery-address-review.ts";
import { getAccountConfig } from "../account/config.ts";
import { readAccountSessionCookie } from "../account/session.ts";
import { isGuestCartEnabled, isGuestOrdersEnabled } from "../guest/config.ts";
import { readGuestOrderSession } from "../guest/order-session.ts";
import { guestOrdersJson as json, readGuestOrdersBody } from "../guest/orders-http.ts";
import { readGuestSession } from "../guest/session.ts";
import { guestCheckoutBinding, readCheckoutReview } from "./checkout-review.ts";

const upstreamReceipt = z.object({ statusCode: z.literal(201), data: cartOrderReceipt.extend({
  itemsCount: z.int().min(1).max(2), sourcePlanMode: z.literal("N/A"), currency: z.literal("VND"),
  items: z.array(z.object({ sourceRingDesignDraftId: z.uuidv4(), personalizationPackage: z.literal("NONE") })).min(1).max(2),
}) });
const orderFailure = (status: number, code: string, error: string) => json({ code, error }, status);
const uncertain = () => orderFailure(502, "uncertain",
  "We could not confirm whether your order was placed. Retry this same order or check Orders.");

export async function placeCartOrder(request: Request, scope: "guest" | "account") {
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
  try {
    const response = await fetch(`${config.baseUrl}/orders`, {
      method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json", ...credential },
      body: JSON.stringify({ ...details, ...(command.fulfillmentMode === "DELIVERY" && { deliveryAddress: command.delivery.address }),
        requestId, selectedDraftIds, expectedDrafts, expectedTotal, confirmFinalQuote: true }),
      credentials: "omit", redirect: "error", cache: "no-store", signal: AbortSignal.any([request.signal, AbortSignal.timeout(18_000)]),
    });
    if (response.status === 201) {
      const { data } = upstreamReceipt.parse(await response.json());
      const converted = new Set(data.items.map(({ sourceRingDesignDraftId }) => sourceRingDesignDraftId));
      if (data.orderId !== requestId || data.itemsCount !== selectedDraftIds.length || converted.size !== selectedDraftIds.length ||
          data.items.length !== selectedDraftIds.length || selectedDraftIds.some((id) => !converted.has(id))) return uncertain();
      return json(cartOrderReceipt.parse(data), 201);
    }
    if (response.status === 409) {
      const conflict = z.object({ message: z.string() }).safeParse(await response.json().catch(() => null)).data;
      if (conflict?.message.includes("REQUEST_ID_IN_USE")) return uncertain();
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
