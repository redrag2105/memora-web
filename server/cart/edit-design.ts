import { fetchFromGateway } from "../trusted-client-ip.ts";
import { z } from "zod";
import { getAccountConfig } from "../account/config";
import { readAccountSessionCookie } from "../account/session";
import { readGuestOrdersBody } from "../guest/orders-http";
import { isGuestCartEnabled } from "../guest/config";
import { readGuestSession } from "../guest/session";
import { loadStudioRing } from "../catalog/published-ring";
import { readActiveCart, readAccountCartAddReceipt, matchesAccountCartAdd } from "@/lib/catalog/account-cart";
import { cartDesignEditor, cartDesignUpdate, confirmedCartDesignUpdate, type DesignStone } from "@/lib/catalog/cart-design";
import { guestCartClaimConflict } from "@/lib/catalog/cart-claim-conflict";
import { gemstoneLimit } from "@/lib/catalog/gemstone-selection";
import { listPublicRingTemplates } from "@/lib/catalog/public-catalog";
import { readPublicCertifiedStones } from "@/lib/catalog/public-certified-stones";
import { PublicRingEstimateError } from "@/lib/catalog/public-ring-estimate";
import { calculateMemoraPublicPriceEstimate, readMemoraPublicApi } from "@/lib/memora-public-api";
import { quotedRingCartBody, CartPriceChanged } from "./quoted-ring";
import { outOfStockMessage, readCartConflictMessage } from "./stock-conflict";

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const failure = (error: string, status: number) => json({ error }, status);
const changed = "This ring changed. Reopen it from your cart before saving again.";
const revisionConflict = () => json({ error: changed, code: "revision-conflict" }, 409);

export async function editCartDesign(request: Request, scope: "guest" | "account", write = false) {
  const config = getAccountConfig();
  if (!config || (scope === "guest" && !isGuestCartEnabled())) return failure("Cart editing is unavailable.", 404);
  const url = new URL(request.url);
  if (write && (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return failure("This request could not be verified.", 403);
  }
  const cookies = request.headers.get("Cookie");
  const account = scope === "account" && readAccountSessionCookie(cookies, config.secret);
  const guest = scope === "guest" && readGuestSession(cookies, config.secret);
  const credentials = new Headers({ Accept: "application/json" });
  if (account && account.accessExpiresAt > Date.now()) credentials.set("Authorization", `Bearer ${account.accessToken}`);
  else if (guest) credentials.set("X-Guest-Session", guest.token);
  else return failure("Your cart session ended. Return to the cart to continue.", 401);
  const update = write ? cartDesignUpdate.safeParse(await readGuestOrdersBody(request, 20_000)).data : undefined;
  const draftId = write ? update?.draftId : z.uuid().safeParse(url.searchParams.get("draft")).data;
  if (!draftId || (!write && url.searchParams.size !== 1)) return failure("Choose a saved design.", 400);

  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(22_000)]);
  const readCart = async () => {
    const response = await fetchFromGateway(`${config.baseUrl}/cart`, { headers: credentials, cache: "no-store", redirect: "error", signal });
    if (response.status !== 200) throw new Error("Cart unavailable");
    return readActiveCart(await response.json());
  };
  let sent = false;
  try {
    const before = await readCart();
    const current = before.items.find((item) => item.draftId === draftId);
    if (!current || !current.updatedAt) return failure("This design is no longer available for editing.", 404);
    const templates = await listPublicRingTemplates(readMemoraPublicApi);
    const template = templates.find(({ templateCode }) => templateCode === current.templateCode);
    if (!template) return failure("This ring is no longer available in the catalog.", 409);
    if (update) {
      const { selection, revision } = update;
      if (scope === "guest" && selection.personalizationPackage !== "NONE") {
        return failure("Sign in to save Fingerprint or SoundWave engraving.", 403);
      }
      if (current.updatedAt !== revision ||
          selection.templateCode !== current.templateCode || selection.templateId !== template.id) return revisionConflict();
      const { templateVariantId, ...body } = await quotedRingCartBody(selection, readMemoraPublicApi, calculateMemoraPublicPriceEstimate);
      const latest = await readCart();
      const latestItem = latest.items.find((item) => item.draftId === draftId);
      if (latest.id !== before.id || latestItem?.updatedAt !== revision || latestItem.templateVariantId !== current.templateVariantId) {
        return revisionConflict();
      }
      credentials.set("Content-Type", "application/json");
      sent = true;
      const response = await fetchFromGateway(`${config.baseUrl}/cart/items/${draftId}`, {
        method: "PATCH", headers: credentials,
        body: JSON.stringify(templateVariantId === current.templateVariantId ? body : { ...body, templateVariantId }),
        cache: "no-store", redirect: "error", signal,
      });
      if (response.status === 409) {
        const message = await readCartConflictMessage(response);
        const difference = scope === "guest" && guestCartClaimConflict(message);
        if (difference) return json(difference, 409);
        if (message === "OUT_OF_STOCK" || message.startsWith("OUT_OF_STOCK:")) return failure(outOfStockMessage, 409);
        if (message.startsWith("VARIANT_CHANGE_CONFLICT")) return failure("The selected size or gemstone cannot be used with this material. Review your selections.", 409);
      }
      if ([400, 404, 409, 422].includes(response.status)) return revisionConflict();
      if (response.status !== 200) throw new Error("Update unavailable");
      const responseBody = z.object({ statusCode: z.literal(200), data: z.unknown() }).parse(await response.json());
      const receipt = readAccountCartAddReceipt({ ...responseBody, statusCode: 201 }, selection);
      const after = await readCart();
      const saved = after.items.find((item) => item.draftId === receipt.draftId);
      const confirmed = confirmedCartDesignUpdate({ ...receipt, revision: saved?.updatedAt }, draftId, revision, selection.estimatedPrice);
      if (after.id !== before.id || !saved || !confirmed || !matchesAccountCartAdd(saved, selection) || saved.estimatedPrice !== confirmed.estimatedPrice) {
        throw new Error("Update could not be confirmed");
      }
      return json(confirmed);
    }
    if (current.gemstoneSelections.length > gemstoneLimit) return failure("This design has too many gemstones to edit in Studio.", 409);
    const ring = await loadStudioRing(template, undefined, undefined, { skipModel: true });
    if (!ring.variants.some(({ id }) => id === current.templateVariantId)) return failure("The saved material is no longer available.", 409);
    const gemstones: DesignStone[] = [];
    for (const stone of current.gemstoneSelections) {
      if (!stone.certifiedGemstoneId) {
        if (!ring.standardStones?.some(({ variantId, optionId, slotNumber }) =>
          variantId === current.templateVariantId && optionId === stone.gemstoneOptionId && slotNumber === stone.slotNumber)) {
          return failure("A saved gemstone could not be verified. The design is still in your cart.", 409);
        }
        gemstones.push({ kind: "standard", optionId: stone.gemstoneOptionId, slotNumber: stone.slotNumber });
        continue;
      }
      let certified;
      let offset: number | null = 0;
      for (let page = 0; page < 5 && offset !== null && !certified; page += 1) {
        const result = await readPublicCertifiedStones({ templateId: template.id, variantId: current.templateVariantId,
          slotNumber: stone.slotNumber, offset }, readMemoraPublicApi);
        certified = result?.items.find((item) => item.id === stone.certifiedGemstoneId && item.optionId === stone.gemstoneOptionId);
        offset = result?.nextOffset ?? null;
      }
      if (!certified) return failure("The saved certified stone could not be verified. The design is still in your cart.", 409);
      gemstones.push({ kind: "certified", ...certified });
    }
    return json(cartDesignEditor.parse({ ring, seed: {
      draftId, revision: current.updatedAt, variantId: current.templateVariantId, targetSize: current.targetSize,
      personalizationPackage: current.personalizationPackage, memoryEnabled: current.memoryEnabled,
      carePlan: current.maintenancePlan === "POLISHING_3Y", gemstones,
    } }));
  } catch (error) {
    if (error instanceof CartPriceChanged) return json({ error: error.message, code: "price-changed" }, 409);
    if (!sent && error instanceof PublicRingEstimateError && [400, 404, 409, 422].includes(error.status)) {
      return failure("The chosen material, size or gemstone is no longer available together. Review your selections.", 409);
    }
    return failure(sent ? "The update could not be confirmed. Open your cart to check the saved design."
      : "The saved design is temporarily unavailable.", 502);
  }
}
