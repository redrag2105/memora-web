import { hasFingerprint } from "../../lib/orders/mainflow.ts";
import { fetchFromGateway } from "../trusted-client-ip.ts";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { acceptanceConsentType, acceptanceProof } from "../../lib/account-consent-acceptance.ts";
import {
  readAccountOrderDetail, readOrderConsentRecords, readOrderPayments, readOrderRings, type OrderConsentRecord,
} from "../../lib/account-orders.ts";
import { hasPaidSoundwaveDeposit } from "../../lib/account-soundwave.ts";
import { findConsentText } from "../../lib/personalization-policy-content.ts";
import { readCurrentPersonalizationPolicies } from "../../lib/personalization-policies.ts";
import { readGuestOrdersBody } from "../guest/orders-http.ts";
import { getAccountConfig } from "./config.ts";
import { readAccountSessionCookie } from "./session.ts";

const submission = z.strictObject({ orderId: z.uuid(), proof: acceptanceProof, acknowledged: z.literal(true) });
const sourcePlan = z.object({ data: z.object({ sourcePlanMode: z.enum(["N/A", "SHARED", "SEPARATE"]) }) });
const failure = "Personalization consent is temporarily unavailable. Refresh the order to try again.";
const stale = "Consent for these rings changed. Review the current policy and selection before trying again.";

type Ring = ReturnType<typeof readOrderRings>[number];
const response = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

class UpstreamConsentError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(failure);
    this.status = status;
  }
}

export function consentGroups(payload: unknown, rings: Ring[]) {
  if (!rings.length || rings.some((ring, index) => !ring.personalizationPackage || ring.itemNo !== index + 1)) return [];
  const personalized = rings.filter(({ personalizationPackage }) => hasFingerprint(personalizationPackage));
  const samePackagePair = personalized.length === 2 &&
    personalized[0].personalizationPackage === personalized[1].personalizationPackage;
  const mode = sourcePlan.safeParse(payload).data?.data.sourcePlanMode;
  if (samePackagePair ? mode !== "SHARED" && mode !== "SEPARATE" : mode !== "N/A") return [];

  return (mode === "SHARED" ? [personalized] : personalized.map((ring) => [ring])).map((group) => ({
    rings: group,
    consentType: acceptanceConsentType.parse(`${group[0].personalizationPackage}_PROCESSING`),
    ringItemIds: group.map(({ id }) => id),
    ringNumbers: group.map(({ itemNo }) => itemNo),
  }));
}

export function readConsentCoverage(payload: unknown, rings: Ring[], records: OrderConsentRecord[]) {
  const scopes = consentGroups(payload, rings);
  if (!scopes.length || records.some(({ ringItemIds }) =>
    ringItemIds.some((id) => !rings.some((ring) => ring.id === id)))) return;
  const active = records.filter(({ status }) => status === "ACCEPTED");
  const acceptedRingIds: string[] = [];
  for (const { ringItemIds, consentType } of scopes) {
    const overlapping = active.filter((item) => item.ringItemIds.some((id) => ringItemIds.includes(id)));
    if (!overlapping.length) continue;
    const [record] = overlapping;
    if (overlapping.length !== 1 || record.revokedAt !== null || record.consentType !== consentType ||
      record.ringItemIds.length !== ringItemIds.length || !record.ringItemIds.every((id) => ringItemIds.includes(id))) return;
    acceptedRingIds.push(...ringItemIds);
  }
  return { state: scopes.every(({ ringItemIds }) => ringItemIds.every((id) => acceptedRingIds.includes(id)))
    ? "complete" as const : "pending" as const, acceptedRingIds };
}

export function createConsentAcceptance(findText = findConsentText) {
  return async (request: Request) => {
    const config = getAccountConfig();
    if (!config) return response({ error: failure }, 503);
    const url = new URL(request.url);
    const accepting = request.method === "POST";
    if (accepting && (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin))) {
      return response({ error: "This request could not be verified." }, 403);
    }
    const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
    const renew = () => response({ error: "Sign in again to review personalization consent." }, 401);
    if (!session || session.accessExpiresAt <= Date.now()) return renew();
    const input = accepting ? submission.safeParse(await readGuestOrdersBody(request, 1024)).data : undefined;
    const search = [...url.searchParams];
    const orderId = z.uuid().safeParse(accepting ? input?.orderId : search.length === 1 && url.searchParams.get("order")).data;
    if (!orderId) return response({ error: "Choose an order and confirm that you agree to the policy." }, 400);
    const path = `/orders/${orderId}`;
    const consentPath = `${path}/consents`;

    const send = (target: string, body?: unknown) => {
      if (session.accessExpiresAt <= Date.now()) throw new UpstreamConsentError(401);
      return fetchFromGateway(config.baseUrl + target, {
        method: body === undefined ? "GET" : "POST", cache: "no-store", credentials: "omit", redirect: "error",
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(6000)]),
        headers: { Accept: "application/json", Authorization: `Bearer ${session.accessToken}`,
          ...(body !== undefined && { "Content-Type": "application/json" }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    };
    const read = async (target: string) => {
      const result = await send(target);
      if (result.status === 200) return result.json() as Promise<unknown>;
      void result.body?.cancel().catch(() => undefined);
      throw new UpstreamConsentError(result.status);
    };
    const readConsents = async () => readOrderConsentRecords(await read(consentPath), orderId);
    const notApplicable = () => accepting ? response({ error: stale }, 409) : response({ state: "not-applicable" });
    let submitted = false;

    try {
      const order = await read(path);
      const detail = readAccountOrderDetail(order, orderId);
      if (!detail) return response({ error: "This order is unavailable." }, 404);
      if (detail.order.status !== "DESIGN_IN_PROGRESS") return notApplicable();
      const rings = readOrderRings(order);
      const scopes = consentGroups(order, rings);
      if (!scopes.length) return notApplicable();
      const [payments, records, { consentPolicyVersion }] = await Promise.all([
        read(`${path}/payments`), readConsents(), readCurrentPersonalizationPolicies(read),
      ]);
      if (!hasPaidSoundwaveDeposit(readOrderPayments(payments, orderId))) return notApplicable();
      if (records.some(({ ringItemIds }) => ringItemIds.some((id) => !rings.some((ring) => ring.id === id)))) {
        return response({ error: failure }, 502);
      }

      const active = records.filter(({ status }) => status === "ACCEPTED");
      const options = scopes.map(({ rings: group, ...scope }) => {
        const content = findText(consentPolicyVersion, scope.consentType);
        const proof = createHmac("sha256", config.secret).update(JSON.stringify([
          "accept-personalization-v1", session.accessToken, orderId, consentPolicyVersion, scope.consentType,
          group.map(({ id, itemNo, currentVersionId }) => [id, itemNo, currentVersionId]), content,
        ])).digest("hex");
        return { ...scope, proof, content, overlapping: active.filter(({ ringItemIds }) =>
          ringItemIds.some((id) => scope.ringItemIds.includes(id))) };
      });

      if (!input) {
        const coverage = readConsentCoverage(order, rings, records);
        if (!coverage) {
          return response({ error: "The current consent records do not match the ring selection. Contact Memora for help." }, 409);
        }
        const pending = options.filter(({ overlapping }) => !overlapping.length);
        if (coverage.state === "complete") return response({ state: "complete" });
        if (pending.some(({ content }) => !content)) return response({ state: "unavailable" });
        return response({ state: "ready", policyVersion: consentPolicyVersion, options: pending.map(
          ({ consentType, proof, content, ringNumbers }) => ({ consentType, proof, content, ringNumbers }),
        ) });
      }

      const option = options.find(({ proof }) => timingSafeEqual(Buffer.from(input.proof, "hex"), Buffer.from(proof, "hex")));
      if (!option?.content) return response({ error: stale }, 409);
      const matches = (record: OrderConsentRecord) => record.consentId && record.revokedAt === null &&
        record.status === "ACCEPTED" && record.policyVersion === consentPolicyVersion &&
        record.consentType === option.consentType && record.ringItemIds.length === option.ringItemIds.length &&
        record.ringItemIds.every((id) => option.ringItemIds.includes(id));
      if (option.overlapping.length) {
        return option.overlapping.length === 1 && option.overlapping.some(matches)
          ? response({ state: "accepted" }) : response({ error: stale }, 409);
      }

      submitted = true;
      const result = await send(consentPath, {
        consentType: option.consentType, policyVersion: consentPolicyVersion, ringItemIds: option.ringItemIds,
      }).catch(() => undefined);
      void result?.body?.cancel().catch(() => undefined);
      if (result?.status === 401) return renew();
      if (result?.status === 403 || result?.status === 404) return response({ error: "This order is unavailable." }, 404);
      if ((await readConsents()).some(matches)) return response({ state: "accepted" });
      if (result?.status === 409 || result?.status === 412) return response({ error: stale }, 409);
      return response({ error: "Consent could not be confirmed. Refresh the order to check the latest status." }, 502);
    } catch (error) {
      if (error instanceof UpstreamConsentError) {
        if (error.status === 401) return renew();
        if (error.status === 403 || error.status === 404) return response({ error: "This order is unavailable." }, 404);
      }
      return response({ error: submitted ? "Consent could not be confirmed. Refresh the order to check the latest status." : failure }, 502);
    }
  };
}
