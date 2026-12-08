import { z } from "zod";
import { checkoutTicket } from "../../../../../lib/catalog/cart-order.ts";
import { guestCheckoutBinding, readCheckoutReview } from "../../../../../server/cart/checkout-review.ts";
import { isGuestCartEnabled } from "../../../../../server/guest/config.ts";
import { readGuestSession } from "../../../../../server/guest/session.ts";
import { guestOrderCookie, guestOrderLinkCookie, readGuestOrderAccess, readGuestOrderChallenge,
  readGuestOrderLinkOffer } from "../../../../../server/guest/order-session.ts";
import { guestOrdersJson as json, guestOrdersRequest, readGuestOrdersBody } from "../../../../../server/guest/orders-http.ts";

const email = z.string().trim().toLowerCase().pipe(z.email().max(320));
const input = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("request"), email, checkoutTicket: checkoutTicket.optional() }),
  z.strictObject({ action: z.literal("confirm"), otp: z.string().regex(/^\d{6}$/) }),
]);
const unavailable = "Email verification is temporarily unavailable. Try again.";
const invalidCode = "That code is invalid or expired. Check your email or request a new code.";

export async function POST(request: Request) {
  const config = guestOrdersRequest(request);
  if (!config) return json({ error: "Guest orders are unavailable." }, 404);
  if (!config.sameOrigin || config.url.search) return json({ error: "This request could not be verified." }, 403);
  const command = input.safeParse(await readGuestOrdersBody(request, 2048)).data;
  if (!command) return json({ error: "Enter a valid email or six-digit code." }, 400);
  const confirming = command.action === "confirm";
  const { session } = config;
  if (confirming && (session?.kind !== "challenge" || session.expiresAt <= Date.now())) return json({ error: invalidCode }, 400);
  const savedBinding = confirming && session?.kind === "challenge" ? session.checkoutBinding : undefined;
  const ticket = command.action === "request" ? command.checkoutTicket : undefined;
  const guestCart = (savedBinding || ticket) && isGuestCartEnabled()
    ? readGuestSession(request.headers.get("Cookie"), config.secret) : null;
  const binding = guestCart ? guestCheckoutBinding(guestCart.token, config.secret) : undefined;
  if ((savedBinding && savedBinding !== binding) || (ticket && (!guestCart ||
      !readCheckoutReview(ticket, { scope: "guest", token: guestCart.token }, config.secret)))) {
    return json({ error: "The guest cart or checkout changed. Check your cart again before verifying." }, 409);
  }
  const started = Date.now();
  const body = command.action === "request"
    ? { contactEmail: command.email }
    : { challengeId: session?.credential, otp: command.otp };
  try {
    const response = await fetch(`${config.baseUrl}/identities/guest/verify/${command.action}`, {
      method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json",
        ...(savedBinding && guestCart && { "X-Guest-Session": guestCart.token }) },
      body: JSON.stringify(body), credentials: "omit", redirect: "error", cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(8500)]),
    });
    if (response.status !== (confirming ? 200 : 202)) {
      void response.body?.cancel().catch(() => undefined);
      if (response.status === 429) return json({ error: "Too many verification attempts. Try again shortly." }, 429);
      if (response.status === 400) return json({ error: confirming ? invalidCode : "Check the email address and try again." }, 400);
      return json({ error: unavailable }, 502);
    }
    const payload: unknown = await response.json();
    const verified = confirming ? readGuestOrderAccess(payload, started) : readGuestOrderChallenge(payload, started, command.email, binding);
    if (verified.kind === "access" && savedBinding && session?.kind === "challenge" && session.email) {
      verified.checkout = { binding: savedBinding, email: session.email };
    }
    if (verified.expiresAt <= Date.now()) return json({ error: unavailable }, 502);
    const link = confirming && session?.kind === "challenge" ? readGuestOrderLinkOffer(payload, session.email, started) : null;
    return json({ ok: true }, 200, [guestOrderCookie(verified, config.secret, config.secure),
      guestOrderLinkCookie(link, config.secret, config.secure)]);
  } catch {
    return json({ error: unavailable }, 502);
  }
}
