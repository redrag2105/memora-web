import { fetchFromGateway } from "../trusted-client-ip.ts";
import { z } from "zod";
import { ringDraftPatch, ringDraftQuery } from "../../lib/account-ring-draft.ts";
import { readAccountOrderDetail, readOrderRings, readRingVersions } from "../../lib/account-orders.ts";
import { listPublicRingTemplates, readPublicRingSpecifications } from "../../lib/catalog/public-catalog.ts";
import { readGuestOrdersBody } from "../guest/orders-http.ts";
import { getAccountConfig } from "./config.ts";
import { readAccountSessionCookie } from "./session.ts";

const receipt = z.object({ statusCode: z.literal(200), data: z.object({
  ringItemId: z.uuid(), versionId: z.uuid(), versionNo: z.int().positive(),
  status: z.literal("DRAFT"), targetSize: z.number(), revision: z.string().regex(/^[a-f0-9]{16}$/),
}) });
const unavailable = "This ring draft is temporarily unavailable.";
const changed = "This ring draft changed in another tab or device. Reload it and review the latest selections.";
const contentChanged = "VERSION_CONTENT_CHANGED";
const gatewayConflict = z.object({ message: z.string().regex(/^VERSION_CONTENT_CHANGED:[a-f0-9]{16}$/) });
const renew = "Sign in again to edit this ring.";
const respond = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

class RequestError extends Error {
  readonly status: number;
  readonly contentChanged: boolean;
  constructor(status: number, contentChanged = false) {
    super(unavailable);
    this.status = status;
    this.contentChanged = contentChanged;
  }
}

export async function accountRingDraft(request: Request) {
  const config = getAccountConfig();
  if (!config) return respond({ error: unavailable }, 503);
  const url = new URL(request.url);
  const writing = request.method === "PATCH";
  if (writing && (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return respond({ error: "This request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: renew }, 401);
  const query = writing ? undefined : ringDraftQuery.safeParse(Object.fromEntries(url.searchParams)).data;
  const patch = writing ? ringDraftPatch.safeParse(await readGuestOrdersBody(request, 12_000)).data : undefined;
  const selection = patch ?? query;
  if (!selection || (!writing && [...url.searchParams].length !== 3)) return respond({ error: "Choose a valid ring draft and changes." }, 400);
  const { order: orderId, ring: ringId, version: versionId } = selection;
  const orderPath = `/orders/${orderId}`;
  const versionsPath = `${orderPath}/items/${ringId}/versions`;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(18_000)]);
  const { baseUrl } = config;
  const { accessToken, accessExpiresAt } = session;
  async function send(path: string, body?: object, authenticated = true) {
    if (accessExpiresAt <= Date.now()) throw new RequestError(401);
    const response = await fetchFromGateway(baseUrl + path, {
      method: body ? "PATCH" : "GET", signal, cache: "no-store", credentials: "omit", redirect: "error",
      headers: { Accept: "application/json", ...(authenticated && { Authorization: `Bearer ${accessToken}` }),
        ...(body && { "Content-Type": "application/json" }) },
      body: body && JSON.stringify(body),
    });
    if (response.status !== 200) {
      if (body && response.status === 409) {
        const payload: unknown = await response.json().catch(() => undefined);
        throw new RequestError(409, gatewayConflict.safeParse(payload).success);
      }
      void response.body?.cancel().catch(() => undefined);
      throw new RequestError(response.status);
    }
    return response.json() as Promise<unknown>;
  }

  async function readCurrent() {
    const payload = await send(orderPath);
    const order = readAccountOrderDetail(payload, orderId);
    const ring = readOrderRings(payload).find(({ id }) => id === ringId);
    if (!order || !ring) throw new RequestError(404);
    if (order.order.status !== "DESIGN_IN_PROGRESS" || ring.currentVersionId !== versionId) throw new RequestError(409);
    const version = readRingVersions(await send(versionsPath), orderId, ring).find(({ isCurrent }) => isCurrent);
    if (!version?.draft || !ring.personalizationPackage || version.personalizationPackage !== ring.personalizationPackage ||
        version.personalizationPackage !== "FINGERPRINT") throw new RequestError(409);
    return { ...version, draft: version.draft };
  }

  async function readOptions(current: Awaited<ReturnType<typeof readCurrent>>) {
    const { templateCode, templateVariantId: variantId } = current.draft;
    const read = (path: string) => send(path, undefined, false);
    const template = (await listPublicRingTemplates(read)).find((item) => item.templateCode === templateCode);
    if (!template) return null;
    const specs = await readPublicRingSpecifications(template.id, read, undefined, { includeRequiredGemstones: true });
    const variant = specs.estimateVariants.find(({ id }) => id === variantId);
    const gemstoneSlots = current.gemstones?.filter((stone) => !stone.certifiedGemstoneId && !stone.certificateNumber)
      .flatMap(({ slotNumber, gemstoneOptionId, optionName }) => {
        if (current.gemstones?.filter((stone) => stone.slotNumber === slotNumber).length !== 1) return [];
        const options = specs.standardStones?.filter((stone) => stone.variantId === variantId && stone.slotNumber === slotNumber && stone.optionId !== gemstoneOptionId)
          .map(({ optionId, name }) => ({ id: optionId, name })) ?? [];
        return options.length ? [{ slotNumber, gemstoneOptionId, optionName, options }] : [];
      });
    return { sizeRange: variant ? { min: variant.minSize, max: variant.maxSize } : null, gemstoneSlots };
  }

  try {
    const current = await readCurrent();
    const { draft } = current;
    if (patch && draft.revision !== patch.revision) return respond({ error: changed, code: contentChanged }, 409);
    const options = !patch || patch.targetSize !== undefined || patch.gemstoneSelections
      ? await readOptions(current).catch(() => null) : null;
    const sizeRange = options?.sizeRange ?? null;
    if (!patch) return respond({ version: current.id, revision: draft.revision, targetSize: current.targetSize,
      memoryEnabled: draft.memoryEnabled, sizeRange,
      ...(options?.gemstoneSlots?.length && { gemstoneSlots: options.gemstoneSlots }) });
    const { targetSize, memoryEnabled, gemstoneSelections } = patch;
    if (targetSize !== undefined && (!sizeRange || targetSize < sizeRange.min || targetSize > sizeRange.max)) {
      return respond({ error: "Choose a size within the range available for this ring." }, 422);
    }
    if (gemstoneSelections?.some((stone) => !options?.gemstoneSlots?.some(({ slotNumber, options }) =>
      slotNumber === stone.slotNumber && options.some(({ id }) => id === stone.gemstoneOptionId)))) {
      return respond({ error: "Choose a compatible replacement for an existing standard gemstone." }, 422);
    }
    if ((targetSize === undefined || targetSize === current.targetSize) &&
        (memoryEnabled === undefined || memoryEnabled === draft.memoryEnabled) && !gemstoneSelections) return respond({ state: "saved" });
    const saved = receipt.parse(await send(`${versionsPath}/current`, {
      expectedVersionId: current.id, expectedRevision: draft.revision, targetSize, memoryEnabled, gemstoneSelections,
    })).data;
    const latest = await readCurrent();
    const expectedStones = current.gemstones?.map((stone) => ({
      ...stone, gemstoneOptionId: gemstoneSelections?.find(({ slotNumber }) => slotNumber === stone.slotNumber)?.gemstoneOptionId ?? stone.gemstoneOptionId,
    }));
    const stonesMatch = !expectedStones || (latest.gemstones?.length === expectedStones.length &&
      expectedStones.every((stone) => latest.gemstones?.some((next) => next.slotNumber === stone.slotNumber &&
        next.certifiedGemstoneId === stone.certifiedGemstoneId && next.gemstoneOptionId === stone.gemstoneOptionId)));
    if (saved.ringItemId !== ringId || saved.versionId !== versionId || saved.versionNo !== latest.versionNo ||
        saved.revision !== latest.draft.revision || saved.targetSize !== latest.targetSize ||
        latest.targetSize !== (targetSize ?? current.targetSize) || latest.draft.memoryEnabled !== (memoryEnabled ?? draft.memoryEnabled) ||
        !stonesMatch) {
      return respond({ error: changed }, 409);
    }
    return respond({ state: "saved" });
  } catch (error) {
    if (error instanceof RequestError) {
      if (error.status === 401) return respond({ error: renew }, 401);
      if (error.status === 403 || error.status === 404) return respond({ error: unavailable }, 404);
      if (error.contentChanged) return respond({ error: changed, code: contentChanged }, 409);
      if ([400, 409, 412, 422].includes(error.status)) return respond({ error: changed }, 409);
      if (error.status === 429) return respond({ error: "Wait a moment and try again." }, 429);
    }
    return respond({ error: writing ? "The update could not be confirmed. Refresh the order to check the current draft." : unavailable }, 502);
  }
}
