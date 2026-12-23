import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import {
  accountCartAddSchema, accountCartDuplicateInput, accountCartRemoveInput, accountCartReviewInput, canDuplicateAccountCartItem,
  cartItemConfiguration, claimReceipt, matchesAccountCartAdd, readAccountCartAddReceipt, readAccountCartDuplicateReceipt,
  readAccountCartReview, readActiveCart, summarizeCartItem, type ActiveCart,
} from "../lib/catalog/account-cart.ts";
import { readCartRemoveReceipt } from "../lib/catalog/guest-cart.ts";
import { guestCartClaimConflict } from "../lib/catalog/cart-claim-conflict.ts";
import { PublicRingEstimateError } from "../lib/catalog/public-ring-estimate.ts";
import { CartPriceChanged, quotedRingCartBody } from "./cart/quoted-ring.ts";
import { outOfStockMessage, readCartConflictMessage } from "./cart/stock-conflict.ts";
import { guestOrderSyncRequired, guestOrderSyncRequiredMessage } from "../lib/guest-order-sync.ts";
import { trustedGatewayHeaders } from "./trusted-client-ip.ts";
import { getAccountConfig, type AccountConfig } from "./account/config.ts";
import { readAccountSessionCookie, type AccountSession } from "./account/session.ts";
import { duplicateDraft, DuplicateDraftUpstreamError } from "./cart/duplicate-draft.ts";
import { issueCheckoutReview } from "./cart/checkout-review.ts";
import { readCheckoutNotice } from "./cart/checkout-notice.ts";
import { isGuestCartEnabled } from "./guest/config.ts";
import { readGuestOrdersBody } from "./guest/orders-http.ts";
import { multiRingCheckoutUnavailable, orderSourceCapabilityIssue } from "../lib/catalog/order-selection.ts";
import { multiRingCheckoutEnabled } from "./cart/multi-ring-capability.ts";
import { readGuestSession } from "./guest/session.ts";

const unavailable = "The account cart is temporarily unavailable.";
const guestUnavailable = "The guest cart could not be checked.";
const reviewChanged = "Your cart or session changed. Refresh the carts before trying again.";
const uncertain = "The move could not be confirmed. Refresh the carts to see where your rings were saved.";
const bridgeName = "memora_cart_claim";
const bridgePath = "/api/account/cart/claim";
const bridgeContext = Buffer.from(bridgeName + ":v1");
const reviewPattern = /^[a-f0-9]{64}\.[a-f0-9]{64}$/;
const bridgeSchema = z.object({
  review: z.string().regex(reviewPattern), token: z.string().regex(/^gs_[A-Za-z0-9_-]{43}$/), expiresAt: z.int(),
});
type ClaimBridge = z.infer<typeof bridgeSchema>;
type GuestSession = NonNullable<ReturnType<typeof readGuestSession>>;

function json(data: unknown, status = 200, cookie?: string) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store", ...(cookie && { "Set-Cookie": cookie }) } });
}

function error(status: number, code: string, message: string, cookie?: string) {
  return json({ code, error: message }, status, cookie);
}

function getSession(request: Request, config: AccountConfig) {
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  return session && session.accessExpiresAt > Date.now() ? session : null;
}

function digest(secret: Buffer, context: string, data: unknown) {
  return createHmac("sha256", secret).update(context).update("\0").update(JSON.stringify(data)).digest("hex");
}

function accountCartItemKey(context: string, cart: ActiveCart, item: ActiveCart["items"][number], session: AccountSession, config: AccountConfig) {
  return digest(config.secret, context, [session.accessToken, cart.id, cart.expiresAt,
    cartItemConfiguration(item), summarizeCartItem(item), item.estimatedPriceAt, item.updatedAt]);
}

function accountReviewKey(cart: ActiveCart, item: ActiveCart["items"][number], session: AccountSession, config: AccountConfig) {
  if (!item.estimatedPrice || (item.personalizationPackage === "NONE" && item.memoryEnabled)) return;
  return accountCartItemKey("account-cart-estimate", cart, item, session, config);
}

function duplicateKey(cart: ActiveCart, item: ActiveCart["items"][number], session: AccountSession, config: AccountConfig) {
  if (!canDuplicateAccountCartItem(item)) return;
  return accountCartItemKey("account-cart-copy", cart, item, session, config);
}

function accountCartView(cart: ActiveCart, session: AccountSession, config: AccountConfig) {
  return {
    cart: { id: cart.id, items: cart.items.map((item) => ({ ...summarizeCartItem(item), draftId: item.draftId,
      reviewKey: accountReviewKey(cart, item, session, config),
      duplicateKey: duplicateKey(cart, item, session, config),
      removeKey: accountCartItemKey("account-cart-remove", cart, item, session, config),
    })), totalEstimatedPrice: cart.totalEstimatedPrice },
    claimKey: isGuestCartEnabled() ? digest(config.secret, "account-cart-claim", [session.accessToken, cart.id]) : undefined,
  };
}

function guestPreview(cart: ActiveCart, token: string, config: AccountConfig) {
  return {
    items: cart.items.map(summarizeCartItem),
    revision: cart.items.length ? digest(config.secret, "guest-cart-claim", [token, cart.id, cart.expiresAt,
      cart.items.map((item) => [item.draftId, cartItemConfiguration(item), summarizeCartItem(item)]).sort((a, b) =>
        JSON.stringify(a).localeCompare(JSON.stringify(b)))]) : undefined,
  };
}

function upstream(request: Request, config: AccountConfig) {
  return async (credentials: { bearer?: string; guest?: string }, action?: "claim" | { selectedDraftIds: string[] }) => {
    const review = typeof action === "object";
    const path = action === "claim" ? "/cart/claim-guest" : review ? "/cart/validate-checkout" : "/cart";
    const response = await fetch(config.baseUrl + path, {
      method: action ? "POST" : "GET",
      headers: { Accept: "application/json", ...await trustedGatewayHeaders(request.headers), ...(credentials.bearer && { Authorization: `Bearer ${credentials.bearer}` }),
        ...(credentials.guest && { "X-Guest-Session": credentials.guest }), ...(review && { "Content-Type": "application/json" }) },
      body: review ? JSON.stringify(action) : undefined,
      cache: "no-store", credentials: "omit", redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(action === "claim" ? 24_000 : 10_000)]),
    });
    if (response.status !== 200) {
      if (response.status === 409) throw new CartUpstreamError(409, false, await readCartConflictMessage(response));
      void response.body?.cancel().catch(() => undefined);
      throw new CartUpstreamError(response.status);
    }
    return response.json() as Promise<unknown>;
  };
}

class CartUpstreamError extends Error {
  readonly status: number;
  readonly outOfStock: boolean;
  readonly conflict?: string;
  constructor(status: number, outOfStock = false, conflict?: string) {
    super("Cart unavailable");
    this.status = status;
    this.outOfStock = outOfStock;
    this.conflict = conflict;
  }
}

function writeVerified(request: Request, config: AccountConfig) {
  const url = new URL(request.url);
  return !url.search && request.headers.get("Origin") === (config.origin ?? url.origin);
}

function bridgeCookie(value: string, maxAge: number, request: Request, config: AccountConfig) {
  const secure = (config.origin ?? request.url).startsWith("https:") ? "; Secure" : "";
  return `${bridgeName}=${value}; Path=${bridgePath}; Max-Age=${maxAge}; HttpOnly${secure}; SameSite=Strict`;
}

function stageBridge(session: GuestSession, review: string, request: Request, config: AccountConfig) {
  const now = Date.now();
  const expiresAt = Math.min(now + 45_000, session.expiresAt);
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", config.secret, nonce).setAAD(bridgeContext);
  const body = Buffer.concat([cipher.update(JSON.stringify({ token: session.token, expiresAt, review })), cipher.final()]);
  const value = Buffer.concat([nonce, cipher.getAuthTag(), body]).toString("base64url");
  return bridgeCookie(value, Math.max(0, Math.floor((expiresAt - now) / 1000)), request, config);
}

function readBridge(request: Request, config: AccountConfig): ClaimBridge | null {
  const prefix = bridgeName + "=";
  const matching = request.headers.get("Cookie")?.split(";").map((part) => part.trim()).filter((part) => part.startsWith(prefix));
  if (matching?.length !== 1) return null;
  const value = matching[0].slice(prefix.length);
  if (!/^[A-Za-z0-9_-]{40,420}$/.test(value)) return null;
  const packet = Buffer.from(value, "base64url");
  if (packet.toString("base64url") !== value) return null;
  try {
    const cipher = createDecipheriv("aes-256-gcm", config.secret, packet.subarray(0, 12))
      .setAAD(bridgeContext).setAuthTag(packet.subarray(12, 28));
    const proof = bridgeSchema.parse(JSON.parse(Buffer.concat([cipher.update(packet.subarray(28)), cipher.final()]).toString("utf8")));
    return proof.expiresAt > Date.now() ? proof : null;
  } catch {
    return null;
  }
}

export async function readAccountCart(request: Request) {
  const config = getAccountConfig();
  if (!config) return error(404, "disabled", unavailable);
  const session = getSession(request, config);
  if (!session) return error(401, "account-session", "Refresh your account session to view your cart.");
  try {
    const current = readActiveCart(await upstream(request, config)({ bearer: session.accessToken }));
    return json(accountCartView(current, session, config));
  } catch (cause) {
    return cause instanceof CartUpstreamError && cause.status === 401
      ? error(401, "account-session", "Refresh your account session to view your cart.")
      : cause instanceof CartUpstreamError && cause.status === 403
        ? error(403, "forbidden", "Your account cannot access this cart.")
        : error(502, "unavailable", unavailable);
  }
}

export async function addAccountCartItem(request: Request) {
  const sessionMessage = "Sign in again before adding the ring to your account cart.";
  const invalidSelection = "This ring configuration was rejected. Review the size, material and any selected gemstones in Studio.";
  const preflightUnavailable = "We couldn’t verify the current price or ring options. Return to Studio and try the estimate again.";
  const uncertainAdd = "The ring could not be confirmed. Check your cart before trying again.";
  const config = getAccountConfig();
  if (!config) return error(404, "disabled", unavailable);
  if (!writeVerified(request, config)) return error(403, "unverified", "This cart request could not be verified.");
  const session = getSession(request, config);
  if (!session) return error(401, "account-session", sessionMessage);
  const input = accountCartAddSchema.safeParse(await readGuestOrdersBody(request, 20_000));
  if (!input.success) return error(400, "invalid-selection", "Choose a supported ring and size.");

  const deadline = AbortSignal.timeout(20_000);
  const signal = AbortSignal.any([request.signal, deadline]);
  const fetchApi = async (path: string, status: number, bearer?: string, body?: Record<string, unknown>) => {
    signal.throwIfAborted();
    const response = await fetch(config.baseUrl + path, {
      method: body ? "POST" : "GET", signal, cache: "no-store", credentials: "omit", redirect: "error",
      headers: { Accept: "application/json", ...await trustedGatewayHeaders(request.headers), ...(bearer && { Authorization: `Bearer ${bearer}` }),
        ...(body && { "Content-Type": "application/json" }) },
      body: body && JSON.stringify(body),
    });
    // Catalog configuration validation may use 200 or 201.
    if (response.status !== status && !(path === "/catalog/configurations/validate" && response.status === 201)) {
      if (path === "/cart/items" && response.status === 409) {
        const message = await readCartConflictMessage(response);
        throw new CartUpstreamError(response.status, message === "OUT_OF_STOCK" || message.startsWith("OUT_OF_STOCK:"), message);
      }
      void response.body?.cancel().catch(() => undefined);
      throw new CartUpstreamError(response.status);
    }
    return response.json() as Promise<unknown>;
  };
  const readCart = async () => readActiveCart(await fetchApi("/cart", 200, session.accessToken));
  let phase: "preflight" | "write" | "readback" = "preflight";
  try {
    const body = await quotedRingCartBody(input.data,
      (path) => fetchApi(path, 200), (path, body) => fetchApi(path, 200, undefined, body));
    const before = await readCart();
    if (session.accessExpiresAt <= Date.now()) return error(401, "account-session", sessionMessage);
    signal.throwIfAborted();
    phase = "write";
    const receipt = readAccountCartAddReceipt(await fetchApi("/cart/items", 201, session.accessToken, body), input.data);
    phase = "readback";
    const after = await readCart();
    const item = after.items.find(({ draftId }) => draftId === receipt.draftId);
    if (after.id !== before.id || before.items.some(({ draftId }) => draftId === receipt.draftId) ||
        !item || !matchesAccountCartAdd(item, input.data) || item.estimatedPrice !== receipt.estimatedPrice ||
        session.accessExpiresAt <= Date.now()) {
      return error(502, "uncertain", uncertainAdd);
    }
    return json({ draftId: receipt.draftId, estimatedPrice: item.estimatedPrice }, 201);
  } catch (cause) {
    if (phase === "readback") return error(502, "uncertain", uncertainAdd);
    if (deadline.aborted) return phase === "write" ? error(502, "uncertain", uncertainAdd)
      : error(504, "unavailable", preflightUnavailable);
    if (cause instanceof CartUpstreamError && cause.conflict === guestOrderSyncRequired) return error(409, guestOrderSyncRequired, guestOrderSyncRequiredMessage);
    if (cause instanceof CartPriceChanged) return error(409, "price-changed", cause.message);
    if (cause instanceof CartUpstreamError && cause.outOfStock) return error(409, "out-of-stock", outOfStockMessage);
    if (cause instanceof CartUpstreamError && cause.status === 429) {
      return error(429, "rate-limit", "Wait a moment before adding the ring again.");
    }
    if (cause instanceof CartUpstreamError && cause.status === 401) {
      return error(401, "account-session", sessionMessage);
    }
    if ((cause instanceof CartUpstreamError || cause instanceof PublicRingEstimateError) && [400, 404, 422].includes(cause.status)) {
      return error(422, "invalid-selection", invalidSelection);
    }
    return phase === "write" ? error(502, "uncertain", uncertainAdd) : error(502, "unavailable", preflightUnavailable);
  }
}

export async function removeAccountCartItem(request: Request) {
  const config = getAccountConfig();
  if (!config) return error(404, "disabled", unavailable);
  if (!writeVerified(request, config)) return error(403, "unverified", "This cart request could not be verified.");
  const session = getSession(request, config);
  const sessionMessage = "Refresh your account session before removing this ring.";
  if (!session) return error(401, "account-session", sessionMessage);
  const input = accountCartRemoveInput.safeParse(await readGuestOrdersBody(request, 512));
  if (!input.success) return error(400, "invalid-selection", "Choose a ring in your account cart.");
  const { draftId, removeKey } = input.data;
  const changed = () => error(409, "changed", "This ring or account cart changed. Refresh the cart before trying again.");
  const uncertainRemoval = () => error(502, "uncertain", "Removal could not be confirmed. Refresh your cart before trying again.");
  const read = upstream(request, config);
  const readCart = async () => readActiveCart(await read({ bearer: session.accessToken }));

  let before: ActiveCart;
  try {
    before = await readCart();
  } catch (cause) {
    return cause instanceof CartUpstreamError && cause.status === 401
      ? error(401, "account-session", sessionMessage) : error(502, "unavailable", unavailable);
  }
  const item = before.items.find((candidate) => candidate.draftId === draftId);
  const expectedKey = item && accountCartItemKey("account-cart-remove", before, item, session, config);
  if (!expectedKey || !timingSafeEqual(Buffer.from(expectedKey, "hex"), Buffer.from(removeKey, "hex"))) return changed();
  if (session.accessExpiresAt <= Date.now()) return error(401, "account-session", sessionMessage);

  const response = await fetch(`${config.baseUrl}/cart/items/${draftId}`, {
    method: "DELETE", cache: "no-store", credentials: "omit", redirect: "error",
    headers: { Accept: "application/json", Authorization: `Bearer ${session.accessToken}`, ...await trustedGatewayHeaders(request.headers) },
    signal: AbortSignal.any([request.signal, AbortSignal.timeout(8_000)]),
  }).catch(() => null);
  const status = response?.status;
  const definitiveConflict = status === 404 || status === 409;
  let outcome: "removed" | "no-longer-in-cart" = "no-longer-in-cart";
  if (response?.status === 200) {
    try {
      readCartRemoveReceipt(await response.json(), draftId);
      outcome = "removed";
    } catch {
      return uncertainRemoval();
    }
  } else {
    void response?.body?.cancel().catch(() => undefined);
    if (status === 401 || status === 403) return error(401, "account-session", sessionMessage);
    if (status === 429) return error(429, "rate-limit", "Wait a moment before trying again.");
    if (status !== undefined && status < 500 && !definitiveConflict) return uncertainRemoval();
  }

  try {
    const after = await readCart();
    if (after.id !== before.id || session.accessExpiresAt <= Date.now()) return uncertainRemoval();
    if (after.items.some((candidate) => candidate.draftId === draftId)) return definitiveConflict ? changed() : uncertainRemoval();
    return json({ ...accountCartView(after, session, config), draftId, outcome });
  } catch {
    return uncertainRemoval();
  }
}

export async function reviewAccountCart(request: Request, readNotice = readCheckoutNotice) {
  const sessionMessage = "Refresh your account session to check estimates.";
  const unavailableEstimate = "The latest estimates could not be checked. Try again.";
  const changed = () => error(409, "changed", "The selected rings changed. Refresh your cart and check their estimates again.");
  const config = getAccountConfig();
  if (!config) return error(404, "disabled", unavailableEstimate);
  if (!writeVerified(request, config)) return error(403, "unverified", "This cart request could not be verified.");
  const session = getSession(request, config);
  if (!session) return error(401, "account-session", sessionMessage);
  const input = accountCartReviewInput.safeParse(await readGuestOrdersBody(request, 8192));
  if (!input.success) return error(400, "invalid-selection", "Select eligible rings from your account cart.");
  const send = upstream(request, config);
  const credentials = { bearer: session.accessToken };
  const readCart = async () => readActiveCart(await send(credentials));
  const matchSelection = (cart: ActiveCart) => input.data.selected.flatMap(({ draftId, reviewKey }) => {
    const item = cart.items.find((candidate) => candidate.draftId === draftId);
    if (!item) return [];
    const expected = accountReviewKey(cart, item, session, config);
    return expected && timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(reviewKey, "hex")) ? [item] : [];
  });

  try {
    const selected = matchSelection(await readCart());
    if (selected.length !== input.data.selected.length) return changed();
    const sourceIssue = orderSourceCapabilityIssue(selected.map(({ personalizationPackage }) => personalizationPackage));
    if (sourceIssue) return error(422, "source-capability", sourceIssue);
    if (selected.length > 2 && !multiRingCheckoutEnabled()) return error(422, "multi-ring-unavailable", multiRingCheckoutUnavailable);
    if (session.accessExpiresAt <= Date.now()) return error(401, "account-session", sessionMessage);
    const checked = await send(credentials, { selectedDraftIds: selected.map(({ draftId }) => draftId) });
    if (input.data.preview) {
      if (session.accessExpiresAt <= Date.now()) return error(401, "account-session", sessionMessage);
      return json(readAccountCartReview(checked, selected));
    }
    if (matchSelection(await readCart()).length !== selected.length) return changed();
    if (session.accessExpiresAt <= Date.now()) return error(401, "account-session", sessionMessage);
    const result = readAccountCartReview(checked, selected);
    if (!result.isValid && result.issues.some(({ code }) => code === "DRAFT_NOT_IN_CART")) return changed();
    const preP1Notice = result.isValid && result.checkoutQuote &&
      selected.some(({ personalizationPackage }) => personalizationPackage !== "NONE")
      ? await readNotice(config.baseUrl, request.signal).catch(() => undefined) : undefined;
    if (session.accessExpiresAt <= Date.now()) return error(401, "account-session", sessionMessage);
    const checkoutTicket = result.isValid && issueCheckoutReview(result.checkoutQuote, selected,
      { scope: "account", token: session.accessToken }, config.secret, Date.now(), preP1Notice);
    return json(checkoutTicket ? { ...result, checkoutTicket, preP1Notice } : result);
  } catch (cause) {
    if (cause instanceof CartUpstreamError) {
      if (cause.conflict === guestOrderSyncRequired) return error(409, guestOrderSyncRequired, guestOrderSyncRequiredMessage);
      if (cause.status === 401) return error(401, "account-session", sessionMessage);
      if ([400, 404, 409].includes(cause.status)) return changed();
      if (cause.status === 429) return error(429, "rate-limit", "Wait a moment before checking estimates again.");
    }
    return error(502, "unavailable", unavailableEstimate);
  }
}

export async function duplicateAccountCart(request: Request) {
  const config = getAccountConfig();
  if (!config) return error(404, "disabled", unavailable);
  if (!writeVerified(request, config)) return error(403, "unverified", "This cart request could not be verified.");
  const sessionMessage = "Refresh your account session before copying a ring.";
  const session = getSession(request, config);
  if (!session) return error(401, "account-session", sessionMessage);
  const input = accountCartDuplicateInput.safeParse(await readGuestOrdersBody(request, 512));
  if (!input.success) return error(400, "invalid-selection", "Choose a ring in your account cart.");
  const { draftId, requestId } = input.data;
  const changed = () => error(409, "changed", "This ring or account cart changed. Refresh the cart before trying again.");
  const uncertainCopy = () => error(502, "uncertain", "The copy could not be confirmed. Refresh your cart before trying again.");
  const read = upstream(request, config);
  const readCart = async () => readActiveCart(await read({ bearer: session.accessToken }));
  const matches = (cart: ActiveCart) => {
    const item = cart.items.find((candidate) => candidate.draftId === draftId);
    const expected = item && duplicateKey(cart, item, session, config);
    return expected && timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(input.data.duplicateKey, "hex")) ? item : undefined;
  };

  let attemptedWrite = false;
  try {
    const before = await readCart();
    const source = matches(before);
    if (!source) return changed();
    if (session.accessExpiresAt <= Date.now()) return error(401, "account-session", sessionMessage);
    attemptedWrite = true;
    const receipt = await duplicateDraft(config.baseUrl, source.draftId, requestId,
      { Authorization: `Bearer ${session.accessToken}` }, request.signal);
    const draft = readAccountCartDuplicateReceipt(receipt, source);
    const after = await readCart();
    const saved = after.items.find((item) => item.draftId === draft.draftId);
    if (after.id !== before.id || !matches(after) || !saved || saved.estimatedPrice !== draft.estimatedPrice ||
        JSON.stringify(cartItemConfiguration(saved)) !== JSON.stringify(cartItemConfiguration(draft))) return uncertainCopy();
    if (session.accessExpiresAt <= Date.now()) return uncertainCopy();
    return json({ ...accountCartView(after, session, config), copiedDraftId: saved.draftId }, 201);
  } catch (cause) {
    if (cause instanceof DuplicateDraftUpstreamError || cause instanceof CartUpstreamError) {
      if (cause.status === 401) return error(401, "account-session", sessionMessage);
      if (cause.status === 429) return error(429, "rate-limit", "Wait a moment before copying the ring again.");
      if (cause instanceof DuplicateDraftUpstreamError && [400, 403, 404, 409, 422].includes(cause.status)) return changed();
    }
    return attemptedWrite ? uncertainCopy() : error(502, "unavailable", unavailable);
  }
}

export async function previewGuestClaim(request: Request) {
  const config = getAccountConfig();
  if (!config || !isGuestCartEnabled()) return error(404, "disabled", guestUnavailable);
  const guest = readGuestSession(request.headers.get("Cookie"), config.secret);
  if (!guest) return json({ items: [] });
  try {
    const current = readActiveCart(await upstream(request, config)({ guest: guest.token }));
    return json(guestPreview(current, guest.token, config));
  } catch (cause) {
    return cause instanceof CartUpstreamError && cause.status === 401
      ? error(401, "guest-session", "This guest session has expired.")
      : error(502, "unavailable", guestUnavailable);
  }
}

export function prepareGuestClaim(request: Request) {
  const config = getAccountConfig();
  if (!config || !isGuestCartEnabled()) return error(404, "disabled", guestUnavailable);
  if (!writeVerified(request, config)) return error(403, "unverified", "This cart request could not be verified.");
  const review = request.headers.get("X-Cart-Claim-Review");
  if (!review || !reviewPattern.test(review)) return error(400, "invalid-review", reviewChanged);
  const guest = readGuestSession(request.headers.get("Cookie"), config.secret);
  if (!guest) return error(401, "guest-session", "This guest session has expired.");
  // The existing guest and account cookies have disjoint paths. Only the claim
  // endpoint receives this short-lived proof. The original guest session stays intact.
  return new Response(null, { status: 204, headers: { "Cache-Control": "private, no-store",
    "Set-Cookie": stageBridge(guest, review, request, config) } });
}

function reconcileClaim(before: ActiveCart, account: ActiveCart, guest: ActiveCart) {
  if (guest.id !== before.id) throw new Error("The guest cart changed during the claim");
  return before.items.flatMap((item) => {
    const kept = guest.items.find(({ draftId }) => draftId === item.draftId);
    const moved = account.items.find(({ draftId }) => draftId === item.draftId);
    const matches = (candidate: typeof item | undefined) => candidate &&
      JSON.stringify(cartItemConfiguration(candidate)) === JSON.stringify(cartItemConfiguration(item));
    if (kept && !moved && matches(kept)) return [];
    if (kept || !moved || !matches(moved)) throw new Error("A guest draft could not be located after the claim");
    return [{ draftId: item.draftId, previousEstimatedPrice: item.estimatedPrice, estimatedPrice: moved.estimatedPrice,
      priceChanged: item.estimatedPrice !== moved.estimatedPrice }];
  });
}

export async function claimGuestCart(request: Request) {
  const config = getAccountConfig();
  if (!config || !isGuestCartEnabled()) return error(404, "disabled", unavailable);
  if (!writeVerified(request, config)) return error(403, "unverified", "This cart request could not be verified.");
  const clear = bridgeCookie("", 0, request, config);
  const session = getSession(request, config);
  if (!session) return error(401, "account-session", "Refresh your account session before moving the rings.", clear);
  const bridge = readBridge(request, config);
  if (!bridge || bridge.review !== request.headers.get("X-Cart-Claim-Review")) return error(409, "changed", reviewChanged, clear);
  const [accountKey, guestRevision] = bridge.review.split(".");
  const send = upstream(request, config);
  const bearer = session.accessToken;
  const guest = bridge.token;
  const getAccount = async () => readActiveCart(await send({ bearer }));
  const getGuest = async () => readActiveCart(await send({ guest }));

  let attemptedWrite = false;
  try {
    const [from, target] = await Promise.all([getGuest(), getAccount()]);
    if (accountCartView(target, session, config).claimKey !== accountKey ||
        guestPreview(from, guest, config).revision !== guestRevision ||
        target.items.some(({ draftId }) => from.items.some((item) => item.draftId === draftId)) ||
        bridge.expiresAt <= Date.now() || session.accessExpiresAt <= Date.now()) {
      return error(409, "changed", reviewChanged, clear);
    }

    attemptedWrite = true;
    let receipt: ReturnType<typeof claimReceipt.safeParse> | undefined;
    try {
      receipt = claimReceipt.safeParse(await send({ bearer, guest }, "claim"));
    } catch (cause) {
      if (cause instanceof CartUpstreamError && cause.status < 500) {
        const conflict = guestCartClaimConflict(cause.conflict ?? "");
        if (conflict) return json(conflict, 409, clear);
        if (cause.conflict === guestOrderSyncRequired) return error(409, guestOrderSyncRequired, guestOrderSyncRequiredMessage, clear);
        if (cause.status === 401) return error(401, "account-session", "Refresh your account session before moving the rings.", clear);
        if (cause.status === 429) return error(429, "rate-limit", "Wait a moment before trying to move the rings again.", clear);
      }
    }
    const [account, remaining] = await Promise.all([getAccount(), getGuest()]);
    if (account.id !== target.id) return error(502, "uncertain", uncertain, clear);
    const moved = reconcileClaim(from, account, remaining);
    if (receipt?.success) {
      const recorded = receipt.data.data;
      const matched = recorded.drafts.length === moved.length && moved.every((item) => recorded.drafts.some((draft) =>
        draft.sourceDraftId === item.draftId && draft.draftId === item.draftId && draft.estimatedPrice === item.estimatedPrice &&
        draft.previousEstimatedPrice === item.previousEstimatedPrice && draft.priceChanged === item.priceChanged));
      const unresolved = from.items.filter(({ draftId }) => !moved.some((item) => item.draftId === draftId));
      const issuesMatch = unresolved.length === recorded.issues.length && unresolved.every(({ draftId }) =>
        recorded.issues.some((issue) => issue.draftId === draftId));
      if (recorded.cartId !== account.id || !matched || !issuesMatch) return error(502, "uncertain", uncertain, clear);
    } else if (!moved.length) {
      return error(502, "uncertain", uncertain, clear);
    }
    return json({ ...accountCartView(account, session, config), guest: guestPreview(remaining, guest, config),
      moved: moved.length, repriced: moved.filter(({ priceChanged }) => priceChanged).length }, 200, clear);
  } catch {
    return attemptedWrite ? error(502, "uncertain", uncertain, clear) : error(502, "unavailable", "The carts could not be checked. Try refreshing.", clear);
  }
}
