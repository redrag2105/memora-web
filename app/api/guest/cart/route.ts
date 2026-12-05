import {
  guestCartPostSchema, guestCartRemoveSchema, guestCartTemplateCode, guestCartUpdateSchema,
  readGuestCart, readGuestCartDuplicateReceipt, readGuestCartRemoveReceipt, readGuestCartReview, readGuestCartWriteReceipt,
} from "../../../../lib/catalog/guest-cart.ts";
import { estimatePublicRing, PublicRingEstimateError } from "../../../../lib/catalog/public-ring-estimate.ts";
import { getAccountConfig } from "../../../../server/account/config.ts";
import { isGuestCartEnabled } from "../../../../server/guest/config.ts";
import { readGuestSession } from "../../../../server/guest/session.ts";

const limit = 4096;
const unavailable = "The guest cart is temporarily unavailable.";
const conflict = "This ring changed or is no longer in the cart. Refresh the cart and try again.";

class CartUpstreamError extends Error {
  readonly status: number;
  readonly guest: boolean;
  constructor(status: number, guest: boolean) {
    super(unavailable);
    this.status = status;
    this.guest = guest;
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
      if (part.done) return JSON.parse(body + decoder.decode()) as unknown;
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
  if (error instanceof CartUpstreamError || error instanceof PublicRingEstimateError) {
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
  if (url.search || (method !== "GET" && request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return issue(403, "unverified", "This guest cart request could not be verified.");
  }
  const session = readGuestSession(request.headers.get("Cookie"), config.secret);
  if (!session) return issue(401, "guest-expired", "This guest session has expired.");
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(20_000)]);
  const fetchApi = async (path: string, verb: string, body?: object, guest = false) => {
    signal.throwIfAborted();
    if (session.expiresAt <= Date.now()) throw new CartUpstreamError(401, true);
    const response = await fetch(config.baseUrl + path, {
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
      void response.body?.cancel().catch(() => undefined);
      throw new CartUpstreamError(response.status, guest);
    }
    return response.json() as Promise<unknown>;
  };
  const cart = async () => readGuestCart(await fetchApi("/cart", "GET", undefined, true));
  const validate = async (selection: { templateCode: string; variantId: string; targetSize: number }) => {
    const plain = await estimatePublicRing(
      { ...selection, personalizationPackage: "NONE" },
      (path) => fetchApi(path, "GET"),
      (path, body) => fetchApi(path, "POST", body),
    );
    if (plain.breakdown.personalizationFee !== 0) throw new PublicRingEstimateError(422, "Unsupported plain ring price.");
  };

  let attemptedWrite = false;
  try {
    if (method === "GET") return respond(await cart());
    const raw = await readInput(request);
    if (method === "POST") {
      const selection = guestCartPostSchema.safeParse(raw);
      if (!selection.success) return issue(400, "invalid-selection", "Choose a supported ring and size.");
      if ("action" in selection.data) {
        const command = selection.data;
        const current = await cart();
        if (command.action === "review") {
          const selected = current.items.filter(({ draftId }) => command.selectedDraftIds.includes(draftId));
          if (selected.length !== command.selectedDraftIds.length) return issue(409, "changed", conflict);
          const result = await fetchApi("/cart/validate-checkout", "POST", { selectedDraftIds: command.selectedDraftIds }, true);
          return respond(readGuestCartReview(result, selected));
        }
        const source = current.items.find(({ draftId }) => command.draftId === draftId);
        if (!source || command.currentSize !== source.targetSize) return issue(409, "changed", conflict);
        await validate({ templateCode: guestCartTemplateCode, variantId: source.templateVariantId, targetSize: source.targetSize });
        attemptedWrite = true;
        const result = await fetchApi(`/design/drafts/${source.draftId}/duplicate`, "POST", undefined, true);
        const duplicated = readGuestCartDuplicateReceipt(result, source);
        const updated = await cart();
        if (updated.id !== current.id || current.items.some(({ draftId }) => draftId === duplicated.draftId) ||
            !updated.items.some((item) => item.draftId === duplicated.draftId &&
              item.templateVariantId === duplicated.templateVariantId && item.targetSize === duplicated.targetSize)) {
          return issue(502, "uncertain", "The copy could not be confirmed. Refresh the guest cart before trying again.");
        }
        return respond({ draftId: duplicated.draftId }, 201);
      }
      await validate(selection.data);
      const { variantId, targetSize } = selection.data;
      attemptedWrite = true;
      const result = await fetchApi("/cart/items", "POST", {
        templateVariantId: variantId, targetSize, gemstoneSelections: [],
        personalizationPackage: "NONE", memoryEnabled: false, maintenancePlan: "NONE",
      }, true);
      return respond(readGuestCartWriteReceipt(result, { variantId, targetSize }), 201);
    }

    if (method === "PATCH") {
      const update = guestCartUpdateSchema.safeParse(raw);
      if (!update.success) return issue(400, "invalid-selection", "Choose a valid target size.");
      const { draftId, currentSize, targetSize } = update.data;
      const current = (await cart()).items.find((item) => item.draftId === draftId);
      if (!current || current.targetSize !== currentSize) return issue(409, "changed", conflict);
      const variantId = current.templateVariantId;
      await validate({ templateCode: guestCartTemplateCode, variantId, targetSize });
      attemptedWrite = true;
      const result = await fetchApi(`/cart/items/${draftId}`, "PATCH", { targetSize }, true);
      return respond(readGuestCartWriteReceipt(result, { variantId, draftId, targetSize }));
    }

    const remove = guestCartRemoveSchema.safeParse(raw);
    if (!remove.success) return issue(400, "invalid-selection", "Choose a ring in the guest cart.");
    const { draftId, currentSize } = remove.data;
    const current = (await cart()).items.find((item) => item.draftId === draftId);
    if (!current || current.targetSize !== currentSize) return issue(409, "changed", conflict);
    attemptedWrite = true;
    const result = await fetchApi(`/cart/items/${draftId}`, "DELETE", undefined, true);
    return respond(readGuestCartRemoveReceipt(result, draftId));
  } catch (error) {
    return replyToFailure(error, attemptedWrite);
  }
}

export function GET(request: Request) { return handle(request, "GET"); }
export function POST(request: Request) { return handle(request, "POST"); }
export function PATCH(request: Request) { return handle(request, "PATCH"); }
export function DELETE(request: Request) { return handle(request, "DELETE"); }
