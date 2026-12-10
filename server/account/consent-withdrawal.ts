import { fetchFromGateway } from "../trusted-client-ip.ts";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { readAccountOrderDetail, readOrderConsentRecords, readOrderRings, type OrderConsentRecord } from "../../lib/account-orders.ts";
import { readGuestOrdersBody } from "../guest/orders-http.ts";
import { getAccountConfig } from "./config.ts";
import { readAccountSessionCookie } from "./session.ts";

const inputSchema = z.strictObject({ orderId: z.uuid(), proof: z.string().regex(/^[a-f0-9]{64}$/) });
const missing = "This order or consent record is unavailable.";
const stale = "The consent changed. Refresh the order before trying again.";
const locked = "This consent cannot be withdrawn here while the design is submitted or approved. Contact Memora about your request.";
const unavailable = "Consent records are temporarily unavailable.";
const uncertain = "Withdrawal could not be confirmed. Refresh the order to check the latest consent status.";

export function reviewConsentWithdrawal(consent: OrderConsentRecord, rings: ReturnType<typeof readOrderRings>, secret: Buffer, credential: string) {
  if (!consent.consentId || !consent.policyVersion) return;
  const linked = rings.filter(({ id }) => consent.ringItemIds.includes(id));
  if (linked.length !== consent.ringItemIds.length || linked.some(({ personalizationPackage }) =>
    `${personalizationPackage}_PROCESSING` !== consent.consentType)) return;
  const proof = createHmac("sha256", secret).update(JSON.stringify(["consent-withdrawal-v1", credential,
    consent.orderId, consent.consentId, consent.consentType, consent.policyVersion, consent.acceptedAt,
    linked.map(({ id, itemNo, currentVersionId }) => [id, itemNo, currentVersionId])])).digest("hex");
  return { proof, ringNumbers: linked.map(({ itemNo }) => itemNo) };
}

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

class ConsentReadError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(unavailable);
    this.status = status;
  }
}

export async function withdrawAccountOrderConsent(request: Request) {
  const config = getAccountConfig();
  if (!config) return json({ error: unavailable }, 503);
  const url = new URL(request.url);
  if (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin)) {
    return json({ error: "This request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  const renew = () => json({ error: "Sign in again to withdraw consent." }, 401);
  if (!session || session.accessExpiresAt <= Date.now()) return renew();
  const input = inputSchema.safeParse(await readGuestOrdersBody(request, 1024)).data;
  if (!input) return json({ error: "Choose a valid consent record." }, 400);

  const { accessToken, accessExpiresAt } = session;
  const { orderId, proof } = input;
  const orderPath = `/orders/${orderId}`;
  const consentPath = `${orderPath}/consents`;
  const send = (path: string, method: "GET" | "POST") => {
    if (accessExpiresAt <= Date.now()) throw new ConsentReadError(401);
    return fetchFromGateway(config.baseUrl + path, {
      method, cache: "no-store", credentials: "omit", redirect: "error", signal: AbortSignal.any([request.signal, AbortSignal.timeout(6000)]),
      headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}` },
    });
  };
  const read = async (path: string) => {
    const response = await send(path, "GET");
    if (response.status === 200) return response.json() as Promise<unknown>;
    void response.body?.cancel().catch(() => undefined);
    throw new ConsentReadError(response.status);
  };
  const readConsents = async () => readOrderConsentRecords(await read(consentPath), orderId);

  let attempted = false;
  try {
    const order = await read(orderPath);
    if (!readAccountOrderDetail(order, orderId)) return json({ error: missing }, 404);
    const rings = readOrderRings(order);
    const revision = (record: OrderConsentRecord) => reviewConsentWithdrawal(record, rings, config.secret, accessToken)?.proof;
    const submitted = Buffer.from(proof, "hex");
    const consent = (await readConsents()).find((record) => {
      const current = revision(record);
      return current && timingSafeEqual(Buffer.from(current, "hex"), submitted);
    });
    if (!consent?.consentId) return json({ error: stale }, 409);
    const wasRevoked = (record?: OrderConsentRecord) => record?.status === "REVOKED" && record.revokedAt &&
      Date.parse(record.revokedAt) >= Date.parse(record.acceptedAt) && revision(record) === proof;
    if (wasRevoked(consent)) return json({ state: "revoked" });
    if (consent.status !== "ACCEPTED" || consent.revokedAt !== null) return json({ error: stale }, 409);

    attempted = true;
    const response = await send(`${consentPath}/${consent.consentId}/revoke`, "POST").catch(() => undefined);
    void response?.body?.cancel().catch(() => undefined);
    if (response?.status === 401) return renew();
    if (response?.status === 403 || response?.status === 404) return json({ error: missing }, 404);
    if (response?.status === 429) return json({ error: "Wait before checking this consent again." }, 429);
    if (wasRevoked((await readConsents()).find(({ consentId }) => consentId === consent.consentId))) return json({ state: "revoked" });
    if (response?.status === 409 || response?.status === 412) return json({ error: locked }, 409);
    return json({ error: uncertain }, 502);
  } catch (error) {
    if (error instanceof ConsentReadError) {
      if (error.status === 401) return renew();
      if (error.status === 403 || error.status === 404) return json({ error: missing }, 404);
    }
    return json({ error: attempted ? uncertain : unavailable }, 502);
  }
}
