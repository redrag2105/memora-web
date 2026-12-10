import { fetchFromGateway } from "../trusted-client-ip.ts";
import { checkoutDeliveryPlace, deliveryAddressInput, readDeliveryAddressLookup, readReviewedDeliveryPlace } from "../../lib/delivery-address-lookup.ts";
import { isGuestCartEnabled } from "../guest/config.ts";
import { guestOrdersJson as json, guestOrdersRequest, readGuestOrdersBody } from "../guest/orders-http.ts";
import { readGuestSession } from "../guest/session.ts";
import { getAccountConfig } from "./config.ts";
import { readAccountSessionCookie } from "./session.ts";
import { issueDeliveryAddressReview } from "./delivery-address-review.ts";

const unavailable = "Address lookup is temporarily unavailable. Try again.";

export async function deliveryAddressLookup(request: Request, scope: "account" | "guest" | "guest-cart") {
  if (scope === "guest-cart" && !isGuestCartEnabled()) return json({ error: unavailable }, 404);
  const guest = scope === "guest" ? guestOrdersRequest(request) : null;
  const config = scope === "guest" ? guest : getAccountConfig();
  if (!config) return json({ error: unavailable }, 404);
  const url = new URL(request.url);
  if (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin)) {
    return json({ error: "This address lookup could not be verified." }, 403);
  }
  const cookie = request.headers.get("Cookie");
  const account = scope === "account" ? readAccountSessionCookie(cookie, config.secret) : null;
  const guestCart = scope === "guest-cart" ? readGuestSession(cookie, config.secret) : null;
  const verifiedGuest = guest?.session?.kind === "access" && guest.session.identityId ? guest.session : null;
  const expiresAt = account?.accessExpiresAt ?? verifiedGuest?.expiresAt ?? guestCart?.expiresAt;
  const accessError = scope === "guest-cart" ? "Refresh your guest cart to look up an address."
    : scope === "guest" ? "Verify your email again to look up an address." : "Sign in again to look up an address.";
  if (!expiresAt || expiresAt <= Date.now()) return json({ error: accessError }, 401);
  const input = deliveryAddressInput.safeParse(await readGuestOrdersBody(request, 4096)).data;
  if (!input) return json({ error: "Enter a valid address or location." }, 400);

  let path: string;
  switch (input.action) {
    case "wards":
      path = "/delivery-areas/wards";
      break;
    case "suggest": {
      const query = new URLSearchParams({ text: input.text });
      if (input.wardCode) query.set("wardCode", input.wardCode);
      path = `/delivery-addresses/suggestions?${query}`;
      break;
    }
    case "place":
      path = `/delivery-addresses/places/${encodeURIComponent(input.refId)}`;
      break;
    case "reverse":
      path = `/delivery-addresses/reverse?${new URLSearchParams({ latitude: String(input.latitude), longitude: String(input.longitude) })}`;
      break;
  }

  const headers = new Headers({ Accept: "application/json" });
  if (input.action !== "wards") {
    if (account) headers.set("Authorization", `Bearer ${account.accessToken}`);
    else if (verifiedGuest) headers.set("X-Guest-Access", verifiedGuest.credential);
    else if (guestCart) headers.set("X-Guest-Session", guestCart.token);
  }
  try {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(8000)]);
    signal.throwIfAborted();
    if (expiresAt <= Date.now()) return json({ error: accessError }, 401);
    const response = await fetchFromGateway(config.baseUrl + path, { headers, credentials: "omit", redirect: "error", cache: "no-store", signal });
    if (response.status !== 200) {
      void response.body?.cancel().catch(() => undefined);
      if (response.status === 401 || response.status === 403) return json({ error: accessError }, response.status);
      if (response.status === 429) return json({ error: "Too many address lookups. Wait a moment before trying again." }, 429);
      if (response.status === 404 && input.action !== "wards") return json({ error: "No matching address was found. Try a different address." }, 404);
      if (response.status === 400) return json({ error: "This address or location could not be checked. Try a new search." }, 400);
      return json({ error: unavailable }, 502);
    }
    const payload: unknown = await response.json();
    const result = readDeliveryAddressLookup(input.action, payload);
    if (expiresAt <= Date.now()) return json({ error: accessError }, 401);
    const credential = account?.accessToken ?? verifiedGuest?.credential;
    if (input.action === "place" && input.forCheckout && result.result === "coverage" && result.coverage === "served") {
      const checkoutActor = account?.accessToken ?? guestCart?.token;
      const place = readReviewedDeliveryPlace(payload);
      if (place && checkoutActor) {
        const { street, city, ward, wardCode } = place.address;
        const reviewed = checkoutDeliveryPlace.parse({ display: place.display, address: { street, city, ward, wardCode } });
        return json({ ...result, checkout: { ...reviewed,
          review: issueDeliveryAddressReview(config.secret, account ? "checkout-account" : "checkout-guest",
            checkoutActor, input.refId, reviewed) } });
      }
    }
    if (input.action === "place" && input.forChange && credential && scope !== "guest-cart" && result.result === "coverage" && result.coverage === "served") {
      const place = readReviewedDeliveryPlace(payload);
      if (place) return json({ ...result, review: issueDeliveryAddressReview(config.secret, scope, credential, input.refId, place) });
    }
    return json(result);
  } catch {
    return json({ error: unavailable }, 502);
  }
}
