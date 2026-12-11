import { fetchFromGateway } from "../trusted-client-ip.ts";
import { createHmac, timingSafeEqual } from "node:crypto";
import { designCodeInput, designCodeMaterialResponse, designCodeReceipt, designCodeReviewSchema, readDesignCodePreview, redeemDesignCodeInput } from "../../lib/design-code-preview.ts";
import { readActiveCart } from "../../lib/catalog/account-cart.ts";
import { describeCartDesign } from "../../lib/catalog/design-thumbnail.ts";
import { guestCartClaimConflict } from "../../lib/catalog/cart-claim-conflict.ts";
import { getAccountConfig } from "../account/config.ts";
import { readAccountSessionCookie } from "../account/session.ts";
import { isGuestCartEnabled } from "../guest/config.ts";
import { readGuestOrdersBody } from "../guest/orders-http.ts";
import { readGuestSession } from "../guest/session.ts";
import { readCartConflictMessage } from "./stock-conflict.ts";

const unavailable = "The design preview is temporarily unavailable.";
const missingCode = "This Design Code is invalid, expired or already used.";

function respond(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function previewDesignCode(request: Request, scope: "guest" | "account") {
  const config = getAccountConfig();
  if (!config || (scope === "guest" && !isGuestCartEnabled())) return respond({ error: unavailable }, 404);
  const url = new URL(request.url);
  if (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin)) {
    return respond({ error: "This request could not be verified." }, 403);
  }
  const cookie = request.headers.get("Cookie");
  const headers = new Headers({ Accept: "application/json", "Content-Type": "application/json" });
  let credential: string;
  if (scope === "guest") {
    const guest = readGuestSession(cookie, config.secret);
    if (!guest) return respond({ error: "Refresh your guest session to preview this design." }, 401);
    headers.set("X-Guest-Session", guest.token);
    credential = guest.token;
  } else {
    const account = readAccountSessionCookie(cookie, config.secret);
    if (!account || account.accessExpiresAt <= Date.now()) {
      return respond({ error: "Sign in to preview this design." }, 401);
    }
    headers.set("Authorization", `Bearer ${account.accessToken}`);
    credential = account.accessToken;
  }

  const saving = request.method === "PUT";
  const body = await readGuestOrdersBody(request, 512);
  const command = saving ? redeemDesignCodeInput.safeParse(body).data : undefined;
  const input = saving ? command : designCodeInput.safeParse(body).data;
  if (!input) return respond({ error: "Enter a valid Design Code starting with DC-." }, 400);
  const seal = (revision: string, price: number, expiry: string) => createHmac("sha256", config.secret)
    .update(JSON.stringify(["design-code-redeem", scope, credential, input.code, revision, price, expiry])).digest();
  const review = command?.review;
  const changed = "This design or its price changed. Preview it again before saving.";
  const unsaved = "Saving could not be confirmed. Check your cart before trying again.";
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]);
  if (review && (Date.parse(review.expiresAt) <= Date.now() ||
      !timingSafeEqual(seal(review.expectedSourceRevision, review.previewEstimatedPrice, review.expiresAt), Buffer.from(review.proof, "hex")))) {
    return respond({ error: changed }, 409);
  }
  try {
    const payload = { code: input.code, ...(review && {
      expectedSourceRevision: review.expectedSourceRevision, previewEstimatedPrice: review.previewEstimatedPrice,
    }) };
    const upstream = await fetchFromGateway(`${config.baseUrl}/design/drafts/design-code/${saving ? "redeem" : "preview"}`, {
      method: "POST", body: JSON.stringify(payload), headers, cache: "no-store", credentials: "omit", redirect: "error", signal,
    });
    if (upstream.status !== (saving ? 201 : 200)) {
      if (saving && scope === "guest" && upstream.status === 409) {
        const conflict = guestCartClaimConflict(await readCartConflictMessage(upstream));
        if (conflict) return respond(conflict, 409);
      } else void upstream.body?.cancel().catch(() => undefined);
      if (upstream.status === 401) return respond({ error: "Refresh your session to preview this design." }, 401);
      if (upstream.status === 404) return respond({ error: missingCode }, 404);
      if ([400, 409, 422].includes(upstream.status)) return respond({ error: saving ? changed : "This design can no longer be previewed." }, 409);
      if (upstream.status === 429) return respond({ error: "Wait a moment before trying again." }, 429);
      return respond({ error: saving ? unsaved : unavailable }, 502);
    }
    if (review) {
      const { data: saved } = designCodeReceipt.parse(await upstream.json());
      const current = await fetchFromGateway(`${config.baseUrl}/cart`, { headers, cache: "no-store", credentials: "omit", redirect: "error", signal });
      if (current.status !== 200) {
        void current.body?.cancel().catch(() => undefined);
        return respond({ error: unsaved }, 502);
      }
      const item = readActiveCart(await current.json()).items.find(({ draftId }) => draftId === saved.draft.draftId);
      return item?.estimatedPrice === saved.estimatedPrice
        ? respond({ draftId: item.draftId, estimatedPrice: item.estimatedPrice }, 201) : respond({ error: unsaved }, 502);
    }
    const result = readDesignCodePreview(await upstream.json());
    if (!result) return respond({ error: missingCode }, 404);
    const { preview, review: reviewed, templateVariantId, gemstoneSelections } = result;
    // Read the public catalog on the same Gateway as the shared design, without forwarding session credentials.
    const variant = await fetchFromGateway(`${config.baseUrl}/catalog/resize-policies?${new URLSearchParams({ templateVariantId })}`, {
      headers: { Accept: "application/json" }, cache: "no-store", credentials: "omit", redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(2_500)]),
    }).then(async (response) => {
      if (response.status !== 200) {
        void response.body?.cancel().catch(() => undefined);
        return undefined;
      }
      const variant = designCodeMaterialResponse.safeParse(await response.json()).data?.data[0];
      return variant?.templateVariantId === templateVariantId ? variant : undefined;
    }).catch(() => undefined);
    const thumbnail = variant?.templateId && !preview.requiredCertifiedSlots.length
      ? describeCartDesign({ templateId: variant.templateId }, templateVariantId, gemstoneSelections) : undefined;
    return respond({ ...preview, materialName: variant?.materialName, thumbnail, ...(reviewed && { review: designCodeReviewSchema.parse({ ...reviewed,
      proof: seal(reviewed.expectedSourceRevision, reviewed.previewEstimatedPrice, reviewed.expiresAt).toString("hex"),
    }) }) });
  } catch {
    return respond({ error: saving ? unsaved : unavailable }, 502);
  }
}
