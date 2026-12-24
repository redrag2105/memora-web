import { fetchFromGateway } from "../../../../server/trusted-client-ip.ts";
import {
  canEditPlainGuestDraft, guestCartDraftDetailQuerySchema, guestCartDraftDetailSchema, guestCartPostSchema, guestCartRemoveSchema, guestCartTemplateCode, guestCartUpdateSchema,
  isSameGuestCartItem, plainRingCartRequest, readCartRemoveReceipt, readGuestCart, readGuestCartAbandonReceipt, readGuestCartDuplicateReceipt,
  readGuestCartReview, readGuestCartWriteReceipt, sameGuestConfiguration, type GuestCart,
} from "../../../../lib/catalog/guest-cart.ts";
import { matchesAccountCartAdd, readAccountCartAddReceipt, readActiveCart } from "../../../../lib/catalog/account-cart.ts";
import { guestCartClaimConflict } from "../../../../lib/catalog/cart-claim-conflict.ts";
import { estimatePublicRing, PublicRingEstimateError } from "../../../../lib/catalog/public-ring-estimate.ts";
import { retailCarePlanCode } from "../../../../lib/catalog/retail-care-plan.ts";
import { getAccountConfig } from "../../../../server/account/config.ts";
import { duplicateDraft, DuplicateDraftUpstreamError } from "../../../../server/cart/duplicate-draft.ts";
import { CartPriceChanged, quotedRingCartBody } from "../../../../server/cart/quoted-ring.ts";
import { outOfStockMessage, readCartConflictMessage } from "../../../../server/cart/stock-conflict.ts";
import { issueCheckoutReview } from "../../../../server/cart/checkout-review.ts";
import { multiRingCheckoutEnabled } from "../../../../server/cart/multi-ring-capability.ts";
import { orderCheckoutCapabilityIssue } from "../../../../lib/catalog/order-selection.ts";
import { isGuestCartEnabled, isGuestOrdersEnabled } from "../../../../server/guest/config.ts";
import { guestCartSessionKey, readGuestSession } from "../../../../server/guest/session.ts";

// Review carries per-draft gemstone snapshots. Other mutations retain the smaller limit.
const limit = 200_000;
const mutationLimit = 20_000;
const unavailable = "The guest cart is temporarily unavailable.";
const conflict = "This ring changed or is no longer in the cart. Refresh the cart and try again.";

class CartUpstreamError extends Error {
  readonly status: number;
  readonly guest: boolean;
  readonly outOfStock: boolean;
  readonly conflict?: string;

  constructor(status: number, guest: boolean, outOfStock = false, conflict?: string) {
    super(unavailable);
    this.status = status;
    this.guest = guest;
    this.outOfStock = outOfStock;
    this.conflict = conflict;
  }
}

class CartExpiredError extends Error {}

function assertCartNotExpired(cart: GuestCart) {
  if (cart.expiresAt && Date.parse(cart.expiresAt) <= Date.now()) {
    throw new CartExpiredError("This guest cart has expired.");
  }
}

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

function issue(status: number, code: string, error: string) {
  return respond({ code, error }, status);
}

async function readInput(request: Request) {
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json" ||
      !request.body || Number(request.headers.get("Content-Length")) > limit) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let body = "";
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) {
        const input: unknown = JSON.parse(body + decoder.decode());
        return size <= mutationLimit || (request.method === "POST" && input && typeof input === "object" &&
          "action" in input && input.action === "review") ? input : null;
      }
      size += part.value.byteLength;
      if (size > limit) return null;
      body += decoder.decode(part.value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

function replyToFailure(error: unknown, attemptedWrite: boolean) {
  if (error instanceof CartPriceChanged) return issue(409, "price-changed", error.message);
  if (error instanceof CartExpiredError && !attemptedWrite) return issue(409, "cart-expired", error.message);
  if (error instanceof CartUpstreamError || error instanceof PublicRingEstimateError) {
    if (error instanceof CartUpstreamError && error.conflict) {
      const transfer = guestCartClaimConflict(error.conflict);
      if (transfer) return respond(transfer, 409);
    }
    if (error instanceof CartUpstreamError && error.outOfStock) return issue(409, "out-of-stock", outOfStockMessage);
    if (error instanceof CartUpstreamError && error.status === 401 && error.guest) {
      return issue(401, "guest-expired", "This guest session has expired.");
    }
    if ([404, 409].includes(error.status) && attemptedWrite) return issue(409, "changed", conflict);
    if (error.status === 429) return issue(429, "rate-limit", "Wait a moment before trying again.");
    if ([400, 404, 422].includes(error.status)) {
      return issue(422, "invalid-selection", "This ring or size is no longer available.");
    }
  }
  return attemptedWrite
    ? issue(502, "uncertain", "The change could not be confirmed. Refresh the guest cart before trying again.")
    : issue(502, "unavailable", unavailable);
}

async function handle(request: Request, method: "GET" | "POST" | "PATCH" | "DELETE") {
  const config = getAccountConfig();
  if (!config || !isGuestCartEnabled()) return issue(404, "disabled", "The guest cart is unavailable.");
  const url = new URL(request.url);
  if (method !== "GET" && (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return issue(403, "unverified", "This guest cart request could not be verified.");
  }
  const draftQuery = url.search && guestCartDraftDetailQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (draftQuery && (!draftQuery.success || url.searchParams.size !== 2)) {
    return issue(400, "invalid-selection", "Choose one ring from the current guest cart.");
  }
  const session = readGuestSession(request.headers.get("Cookie"), config.secret);
  if (!session) return issue(401, "guest-expired", "This guest session has expired.");
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(20_000)]);
  const fetchApi = async (path: string, verb: string, body?: object, guest = false) => {
    signal.throwIfAborted();
    if (session.expiresAt <= Date.now()) throw new CartUpstreamError(401, true);
    const response = await fetchFromGateway(config.baseUrl + path, {
      method: verb,
      headers: {
        Accept: "application/json",
        ...(guest && { "X-Guest-Session": session.token }),
        ...(body && { "Content-Type": "application/json" }),
      },
      body: body && JSON.stringify(body),
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal,
    });
    if (!response.ok) {
      if (path.startsWith("/cart/items") && response.status === 409) {
        const message = await readCartConflictMessage(response);
        throw new CartUpstreamError(response.status, guest, message === "OUT_OF_STOCK" || message.startsWith("OUT_OF_STOCK:"), message);
      }
      void response.body?.cancel().catch(() => undefined);
      throw new CartUpstreamError(response.status, guest);
    }
    return response.json() as Promise<unknown>;
  };
  const readCart = () => fetchApi("/cart", "GET", undefined, true);
  const cart = async () => {
    const current = readGuestCart(await readCart());
    assertCartNotExpired(current);
    return current;
  };
  const validate = async (selection: { templateCode: string; variantId: string; targetSize: number; maintenancePlan?: typeof retailCarePlanCode }) => {
    const plain = await estimatePublicRing(
      { ...selection, personalizationPackage: "NONE" },
      (path) => fetchApi(path, "GET"),
      (path, body) => fetchApi(path, "POST", body),
    );
    if (plain.breakdown.personalizationFee !== 0) throw new PublicRingEstimateError(422, "Unsupported plain ring price.");
    return plain;
  };

  let attemptedWrite = false;
  try {
    if (method === "GET") {
      const current = await cart();
      if (!draftQuery) return Response.json(current, { headers: {
        "Cache-Control": "private, no-store",
        "X-Memora-Cart-Session": guestCartSessionKey(session, config.secret),
        "X-Memora-Cart-Session-Expires": String(session.expiresAt),
      } });
      const { cartId, draftId } = draftQuery.data;
      const member = current.items.find((item) => item.draftId === draftId);
      if (current.id !== cartId || !member || !canEditPlainGuestDraft(member)) return issue(409, "changed", conflict);
      return respond(guestCartDraftDetailSchema.parse({ cartId, item: member }));
    }
    const raw = await readInput(request);
    if (method === "POST") {
      const selection = guestCartPostSchema.safeParse(raw);
      if (!selection.success) return issue(400, "invalid-selection", "Choose a supported ring and size.");
      if ("action" in selection.data) {
        const command = selection.data;
        const current = await cart();
        if (command.action === "abandon") {
          const changed = () => issue(409, "changed", "The guest cart changed. Refresh it before emptying it.");
          if (current.id !== command.cartId || !current.items.length) return changed();
          assertCartNotExpired(current);
          attemptedWrite = true;
          try {
            const result = await fetchApi("/cart/abandon", "POST", { expectedCartId: current.id }, true);
            return respond(readGuestCartAbandonReceipt(result, current.id));
          } catch (error) {
            if (error instanceof CartUpstreamError && error.status === 409) return changed();
            throw error;
          }
        }
        if (command.action === "review") {
          const changed = () => issue(409, "changed", "Your selection changed. Refresh the guest cart and check prices again.");
          const selected = current.items.filter((item) => command.selected.some((snapshot) =>
            item.draftId === snapshot.draftId && item.templateVariantId === snapshot.templateVariantId &&
            item.targetSize === snapshot.targetSize && item.estimatedPrice === snapshot.estimatedPrice &&
            item.maintenancePlan === snapshot.maintenancePlan && sameGuestConfiguration(item.configuration, snapshot.configuration)));
          if (current.id !== command.cartId || selected.length !== command.selected.length) return changed();
          const capabilityIssue = orderCheckoutCapabilityIssue(selected.length, multiRingCheckoutEnabled());
          if (capabilityIssue) return issue(422, "multi-ring-unavailable", capabilityIssue);

          async function selectionIsCurrent() {
            const latest = await cart();
            return latest.id === current.id && selected.every((item) =>
              latest.items.some((candidate) => candidate.updatedAt === item.updatedAt && isSameGuestCartItem(candidate, item)));
          }

          const selectedDraftIds = selected.map(({ draftId }) => draftId);
          let result: unknown;
          try {
            result = await fetchApi("/cart/validate-checkout", "POST", { selectedDraftIds }, true);
          } catch (error) {
            if (error instanceof CartUpstreamError && [400, 404, 409].includes(error.status) && !(await selectionIsCurrent())) {
              return changed();
            }
            throw error;
          }
          if (!command.preview && !(await selectionIsCurrent())) return changed();
          const review = readGuestCartReview(result, selected);
          if (command.preview) return respond(review);
          if (review.isValid && selected.some((item) => item.configuration && item.configuration.personalizationPackage !== "NONE")) {
            return respond({ ...review, checkoutBlock: "guest-personalization" });
          }
          const checkoutTicket = review.isValid && isGuestOrdersEnabled() &&
            issueCheckoutReview(review.checkoutQuote, selected.map((item) => ({
              ...item, personalizationPackage: item.configuration?.personalizationPackage ?? "NONE",
            })), { scope: "guest", token: session.token }, config.secret);
          return respond(checkoutTicket ? { ...review, checkoutTicket } : review);
        }
        const source = current.items.find(({ draftId }) => command.draftId === draftId);
        if (current.id !== command.cartId || !source || !canEditPlainGuestDraft(source) || command.targetSize !== source.targetSize ||
            command.templateVariantId !== source.templateVariantId || command.estimatedPrice !== source.estimatedPrice ||
            command.maintenancePlan !== source.maintenancePlan) {
          return issue(409, "changed", conflict);
        }
        await validate({ templateCode: guestCartTemplateCode, variantId: source.templateVariantId, targetSize: source.targetSize,
          maintenancePlan: source.maintenancePlan });
        assertCartNotExpired(current);
        const latest = await cart();
        if (latest.id !== current.id || !latest.items.some((item) => isSameGuestCartItem(item, source))) {
          return issue(409, "changed", conflict);
        }
        attemptedWrite = true;
        const result = await duplicateDraft(config.baseUrl, source.draftId, command.requestId,
          { "X-Guest-Session": session.token }, signal).catch((error: unknown) => {
          if (error instanceof DuplicateDraftUpstreamError) throw new CartUpstreamError(error.status, true, false, error.conflict);
          throw error;
        });
        const duplicated = readGuestCartDuplicateReceipt(result, source);
        const updated = await cart();
        if (updated.id !== current.id || !updated.items.some((item) => isSameGuestCartItem(item, source)) ||
            !updated.items.some((item) => isSameGuestCartItem(item, duplicated))) {
          return issue(502, "uncertain", "The copy could not be confirmed. Refresh the guest cart before trying again.");
        }
        return respond({ draftId: duplicated.draftId }, 201);
      }
      if ("estimatedPrice" in selection.data) {
        const chosen = selection.data;
        if (chosen.personalizationPackage !== "NONE") {
          return issue(403, "sign-in-required", "Sign in to save a ring with Fingerprint or SoundWave engraving.");
        }
        const body = await quotedRingCartBody(chosen, (path) => fetchApi(path, "GET"),
          (path, input) => fetchApi(path, "POST", input));
        const current = await readCart();
        assertCartNotExpired(readGuestCart(current));
        const before = readActiveCart(current);
        attemptedWrite = true;
        const receipt = readAccountCartAddReceipt(await fetchApi("/cart/items", "POST", body, true), chosen);
        const after = readActiveCart(await readCart());
        const item = after.items.find(({ draftId }) => draftId === receipt.draftId);
        if (after.id !== before.id || before.items.some(({ draftId }) => draftId === receipt.draftId) ||
            !item || !matchesAccountCartAdd(item, chosen) || item.estimatedPrice !== receipt.estimatedPrice) {
          return issue(502, "uncertain", "The ring could not be confirmed. Check your cart before trying again.");
        }
        return respond(receipt, 201);
      }
      const { carePlan, templateCode, variantId, targetSize } = selection.data;
      const estimate = await validate({ templateCode, variantId, targetSize, maintenancePlan: carePlan?.code });
      if (carePlan && (estimate.carePlan?.fee !== carePlan.fee || estimate.estimatedTotal !== carePlan.estimatedTotal)) {
        return issue(409, "price-changed", "The estimate changed. Check the latest price before adding the ring.");
      }
      const before = await cart();
      attemptedWrite = true;
      const result = await fetchApi("/cart/items", "POST", plainRingCartRequest(selection.data), true);
      const receipt = readGuestCartWriteReceipt(result, { variantId, targetSize, maintenancePlan: carePlan?.code });
      if (carePlan) {
        const after = await cart();
        const item = after.items.find(({ draftId }) => draftId === receipt.draftId);
        if (after.id !== before.id || before.items.some(({ draftId }) => draftId === receipt.draftId) ||
            !item || item.templateVariantId !== variantId || item.targetSize !== targetSize ||
            item.maintenancePlan !== carePlan.code || item.estimatedPrice !== receipt.estimatedPrice) {
          return issue(502, "uncertain", "The ring could not be confirmed. Check your cart before trying again.");
        }
      }
      return respond(receipt, 201);
    }

    if (method === "PATCH") {
      const update = guestCartUpdateSchema.safeParse(raw);
      if (!update.success) return issue(400, "invalid-selection", "Choose a valid target size.");
      const { draftId, currentSize, targetSize, maintenancePlan } = update.data;
      const current = await cart();
      const member = current.items.find((item) => item.draftId === draftId);
      if (!member || !canEditPlainGuestDraft(member) || member.targetSize !== currentSize || member.maintenancePlan !== maintenancePlan) {
        return issue(409, "changed", conflict);
      }
      const variantId = member.templateVariantId;
      await validate({ templateCode: guestCartTemplateCode, variantId, targetSize, maintenancePlan });
      assertCartNotExpired(current);
      attemptedWrite = true;
      const result = await fetchApi(`/cart/items/${draftId}`, "PATCH", { targetSize }, true);
      return respond(readGuestCartWriteReceipt(result, { variantId, draftId, targetSize, maintenancePlan }));
    }

    const remove = guestCartRemoveSchema.safeParse(raw);
    if (!remove.success) return issue(400, "invalid-selection", "Choose a ring in the guest cart.");
    const { draftId, currentSize, configuration } = remove.data;
    const current = (await cart()).items.find((item) => item.draftId === draftId);
    if (!current || current.targetSize !== currentSize || !sameGuestConfiguration(current.configuration, configuration)) return issue(409, "changed", conflict);
    attemptedWrite = true;
    const result = await fetchApi(`/cart/items/${draftId}`, "DELETE", undefined, true);
    return respond(readCartRemoveReceipt(result, draftId));
  } catch (error) {
    return replyToFailure(error, attemptedWrite);
  }
}

export function GET(request: Request) { return handle(request, "GET"); }
export function POST(request: Request) { return handle(request, "POST"); }
export function PATCH(request: Request) { return handle(request, "PATCH"); }
export function DELETE(request: Request) { return handle(request, "DELETE"); }
