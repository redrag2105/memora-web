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
const changed = "This ring draft changed. Refresh the order and review the current version.";
const renew = "Sign in again to edit this ring.";
const respond = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

class RequestError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(unavailable);
    this.status = status;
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
  const patch = writing ? ringDraftPatch.safeParse(await readGuestOrdersBody(request, 1024)).data : undefined;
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
    const response = await fetch(baseUrl + path, {
      method: body ? "PATCH" : "GET", signal, cache: "no-store", credentials: "omit", redirect: "error",
      headers: { Accept: "application/json", ...(authenticated && { Authorization: `Bearer ${accessToken}` }),
        ...(body && { "Content-Type": "application/json" }) },
      body: body && JSON.stringify(body),
    });
    if (response.status !== 200) {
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
        version.personalizationPackage === "NONE") throw new RequestError(409);
    return { ...version, draft: version.draft };
  }

  async function readSizeRange(templateCode: string, variantId: string) {
    const read = (path: string) => send(path, undefined, false);
    const template = (await listPublicRingTemplates(read)).find((item) => item.templateCode === templateCode);
    if (!template) return null;
    const specs = await readPublicRingSpecifications(template.id, read);
    const variant = specs.estimateVariants.find(({ id }) => id === variantId);
    return variant ? { min: variant.minSize, max: variant.maxSize } : null;
  }

  try {
    const current = await readCurrent();
    const { draft } = current;
    if (patch && draft.revision !== patch.revision) return respond({ error: changed }, 409);
    const sizeRange = !patch || patch.targetSize !== undefined
      ? await readSizeRange(draft.templateCode, draft.templateVariantId).catch(() => null) : null;
    if (!patch) return respond({ version: current.id, revision: draft.revision, targetSize: current.targetSize,
      memoryEnabled: draft.memoryEnabled, sizeRange });
    const { targetSize, memoryEnabled } = patch;
    if (targetSize !== undefined && (!sizeRange || targetSize < sizeRange.min || targetSize > sizeRange.max)) {
      return respond({ error: "Choose a size within the range available for this ring." }, 422);
    }
    if ((targetSize === undefined || targetSize === current.targetSize) &&
        (memoryEnabled === undefined || memoryEnabled === draft.memoryEnabled)) return respond({ state: "saved" });
    const saved = receipt.parse(await send(`${versionsPath}/current`, {
      expectedVersionId: current.id, expectedRevision: draft.revision, targetSize, memoryEnabled,
    })).data;
    const latest = await readCurrent();
    if (saved.ringItemId !== ringId || saved.versionId !== versionId || saved.versionNo !== latest.versionNo ||
        saved.revision !== latest.draft.revision || saved.targetSize !== latest.targetSize ||
        latest.targetSize !== (targetSize ?? current.targetSize) || latest.draft.memoryEnabled !== (memoryEnabled ?? draft.memoryEnabled)) {
      return respond({ error: changed }, 409);
    }
    return respond({ state: "saved" });
  } catch (error) {
    if (error instanceof RequestError) {
      if (error.status === 401) return respond({ error: renew }, 401);
      if (error.status === 403 || error.status === 404) return respond({ error: unavailable }, 404);
      if ([400, 409, 412, 422].includes(error.status)) return respond({ error: changed }, 409);
      if (error.status === 429) return respond({ error: "Wait a moment and try again." }, 429);
    }
    return respond({ error: writing ? "The update could not be confirmed. Refresh the order to check the current draft." : unavailable }, 502);
  }
}
