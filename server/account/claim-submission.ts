import { fetchFromGateway } from "../trusted-client-ip.ts";
import { z } from "zod";
import { canStartOrderClaim, matchesNewClaim, newClaimInput, newClaimReceiptEnvelope } from "../../lib/account-claim-submission.ts";
import { readAccountOrderDetail, readOrderRings } from "../../lib/account-orders.ts";
import { readGuestOrdersBody } from "../guest/orders-http.ts";
import { resolveClaimAccess, type ClaimAudience } from "./claim-access.ts";

const missing = "This ring or order is unavailable.";
const changed = "This ring is no longer eligible for this request. Check the order or your existing claims.";
const unavailable = "We could not confirm whether your claim was submitted. Retry with the same details.";
const conflictMessage = z.object({ message: z.string().max(200) });

function json(data: object, status: number) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function submitOrderClaim(request: Request, audience: ClaimAudience) {
  const { config, access } = resolveClaimAccess(request, audience);
  if (!config) return json({ error: unavailable }, 503);
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== (config.origin ?? url.origin)) return json({ error: "This request could not be verified." }, 403);
  if (url.search) return json({ error: "Choose the ring from your order." }, 400);
  const signIn = audience === "guest" ? "Verify your email to submit this claim." : "Sign in to submit this claim.";
  if (!access) return json({ error: signIn }, 401);
  const input = newClaimInput.safeParse(await readGuestOrdersBody(request, 15_000));
  if (!input.success) return json({ error: "Check the ring, claim type and issue details." }, 400);
  const { versionId, ...body } = input.data;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(30_000)]);
  const headers = new Headers(access.headers);
  headers.set("Accept", "application/json");
  const fetchOptions = { cache: "no-store", credentials: "omit", redirect: "error", signal } as const;

  try {
    const selected = await fetchFromGateway(`${config.baseUrl}/orders/${body.orderId}`, { ...fetchOptions, method: "GET", headers });
    if (selected.status !== 200) {
      void selected.body?.cancel().catch(() => undefined);
      if (selected.status === 401) return json({ error: signIn }, 401);
      if ([403, 404].includes(selected.status)) return json({ error: missing }, 404);
      return json({ error: "This order could not be checked. Try again." }, 502);
    }
    const payload: unknown = await selected.json();
    const order = readAccountOrderDetail(payload, body.orderId)?.order;
    const rings = readOrderRings(payload);
    const ring = rings.find(({ id }) => id === body.ringItemId);
    if (!order || !ring || (audience === "guest" && rings.some(({ personalizationPackage }) => personalizationPackage !== "NONE"))) {
      return json({ error: missing }, 404);
    }
    if (!canStartOrderClaim(order) || ring.currentVersionId !== versionId) return json({ error: changed }, 409);
    if (access.expiresAt <= Date.now()) return json({ error: signIn }, 401);

    // Commerce supplies our fresh exact ring. Operations checks the sale proof and
    // compares a replay with the persisted actor and immutable submission fingerprint.
    headers.set("Content-Type", "application/json");
    const submission = await fetchFromGateway(`${config.baseUrl}/claims`, { ...fetchOptions, method: "POST", headers, body: JSON.stringify(body) });
    if (submission.status === 409) {
      const message = conflictMessage.safeParse(await submission.json().catch(() => null)).data?.message;
      return json({ error: message?.startsWith("OPEN_CLAIM_EXISTS:") ? "This ring already has an open claim. View your claims." : changed }, 409);
    }
    if (submission.status !== 201) {
      void submission.body?.cancel().catch(() => undefined);
      if (submission.status === 401) return json({ error: signIn }, 401);
      if ([403, 404].includes(submission.status)) return json({ error: missing }, 404);
      if ([400, 422].includes(submission.status)) return json({ error: "The claim details were not accepted. Check the form." }, 400);
      if (submission.status === 429) return json({ error: "Wait a moment before retrying." }, 429);
      return json({ error: unavailable }, 502);
    }
    const { data } = newClaimReceiptEnvelope.parse(await submission.json());
    if (!matchesNewClaim(data, body.requestId) || Date.parse(data.submittedAt) < Date.parse(order.createdAt)) {
      return json({ error: unavailable }, 502);
    }
    return json(data, 201);
  } catch {
    return json({ error: unavailable }, 502);
  }
}
