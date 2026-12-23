import { fetchFromGateway } from "../../../../../server/trusted-client-ip.ts";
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
const unavailable = "The email verification service is unavailable. Try again shortly.";
const invalidCode = "That code is invalid or expired. Check your email or request a new code.";
// IAM acquires a 60-second resend cooldown before sending the code.
const resendCooldownMs = 60_000;

export async function POST(request: Request) {
  const config = guestOrdersRequest(request);
  if (!config) return json({ error: "Guest orders are unavailable." }, 404);
  if (!config.sameOrigin || config.url.search) return json({ error: "This request could not be verified." }, 403);
  const command = input.safeParse(await readGuestOrdersBody(request, 12_288)).data;
  if (!command) return json({ error: "Enter a valid email or six-digit code." }, 400);
  const confirming = command.action === "confirm";
  const { session } = config;
  if (confirming && (session?.kind !== "challenge" || session.expiresAt <= Date.now())) {
    return json({ code: "challenge-expired", error: "This code expired. Send a new code to continue." }, 400);
  }
  const savedBinding = confirming && session?.kind === "challenge" ? session.checkoutBinding : undefined;
  const ticket = command.action === "request" ? command.checkoutTicket : undefined;
  const guestCart = (savedBinding || ticket) && isGuestCartEnabled()
    ? readGuestSession(request.headers.get("Cookie"), config.secret) : null;
  if ((savedBinding || ticket) && !guestCart) {
    return json({ code: "guest-session", error: "Your guest checkout session ended. Return to your cart to review your rings." }, 401);
  }
  const binding = guestCart ? guestCheckoutBinding(guestCart.token, config.secret) : undefined;
  if ((savedBinding && savedBinding !== binding) || (ticket && (!guestCart ||
      !readCheckoutReview(ticket, { scope: "guest", token: guestCart.token }, config.secret)))) {
    return json({ code: "checkout-changed", error: "Your checkout changed or expired. Return to checkout to get a new code." }, 409);
  }
  const started = Date.now();
  const body = command.action === "request"
    ? { contactEmail: command.email }
    : { challengeId: session?.credential, otp: command.otp };
  try {
    const response = await fetchFromGateway(`${config.baseUrl}/identities/guest/verify/${command.action}`, {
      method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json",
        ...(savedBinding && guestCart && { "X-Guest-Session": guestCart.token }) },
      body: JSON.stringify(body), credentials: "omit", redirect: "error", cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(18_000)]),
    });
    if (response.status !== (confirming ? 200 : 202)) {
      void response.body?.cancel().catch(() => undefined);
      if (response.status === 429) return json({ code: "rate-limit", error: confirming
        ? "Too many attempts for this code. Request a new code when available."
        : "Too many verification requests. Wait before trying again." }, 429);
      if (confirming && [404, 410].includes(response.status)) {
        return json({ code: "challenge-expired", error: "This code expired. Send a new code to continue." }, 400);
      }
      if (response.status === 400 || (confirming && response.status === 422)) {
        return json({ code: confirming ? "invalid-code" : "invalid-email",
          error: confirming ? invalidCode : "Check the email address and try again." }, 400);
      }
      if (response.status === 503 && !confirming) {
        return json({ code: "email-service", error: "The email service couldn’t send a code. Wait a moment and try again." }, 503);
      }
      return json({ code: "verification-service", error: unavailable }, 502);
    }
    const payload: unknown = await response.json();
    const verified = confirming ? readGuestOrderAccess(payload, started) : readGuestOrderChallenge(payload, started, command.email, binding);
    if (verified.kind === "access" && savedBinding && session?.kind === "challenge" && session.email) {
      verified.checkout = { binding: savedBinding, email: session.email };
    }
    if (verified.expiresAt <= Date.now()) return json({ error: unavailable }, 502);
    const link = confirming && session?.kind === "challenge" ? readGuestOrderLinkOffer(payload, session.email, started) : null;
    return json(verified.kind === "challenge" && binding
      ? { ok: true, expiresAt: verified.expiresAt, resendAt: Math.min(verified.expiresAt, Date.now() + resendCooldownMs) }
      : { ok: true }, 200, [guestOrderCookie(verified, config.secret, config.secure),
      guestOrderLinkCookie(link, config.secret, config.secure)]);
  } catch (cause) {
    if (cause instanceof Error && cause.name === "TimeoutError") {
      return json({ code: "verification-timeout", error: confirming
        ? "Verification took too long. Try the code again."
        : "The email service took too long to reply. Check your inbox before requesting another code." }, 504);
    }
    return json({ code: "verification-service", error: unavailable }, 502);
  }
}
