import { fetchFromGateway } from "../trusted-client-ip.ts";
import { z } from "zod";
import { dataRightsReceipt, dataRightsRequest } from "../../lib/data-rights.ts";
import { guestOrdersJson as json, readGuestOrdersBody } from "../guest/orders-http.ts";
import { resolveClaimAccess, type ClaimAudience } from "./claim-access.ts";

const upstreamReceipt = z.object({ statusCode: z.literal(201), data: dataRightsReceipt });
const uncertain = "We could not confirm whether your request was received. Retry the same request.";

export async function submitDataRightsRequest(request: Request, audience: ClaimAudience) {
  const { config, access } = resolveClaimAccess(request, audience);
  if (!config) return json({ error: "Privacy requests are unavailable right now." }, 503);
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== (config.origin ?? url.origin)) return json({ error: "This request could not be verified." }, 403);
  const input = dataRightsRequest.safeParse(await readGuestOrdersBody(request, 1024)).data;
  if (!input || url.search) return json({ error: "Choose a valid privacy request type." }, 400);
  const signIn = audience === "guest" ? "Verify your email to continue." : "Sign in to submit your request.";
  if (!access || access.expiresAt <= Date.now()) return json({ error: signIn }, 401);

  try {
    const response = await fetchFromGateway(`${config.baseUrl}/data-rights/requests`, {
      method: "POST", headers: { ...access.headers, Accept: "application/json", "Content-Type": "application/json" },
      credentials: "omit", redirect: "error", cache: "no-store", body: JSON.stringify(input),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]),
    });
    if (response.status === 201) {
      const data = upstreamReceipt.parse(await response.json()).data;
      if (data.caseId.toLowerCase() !== input.requestId.toLowerCase() || data.requestType !== input.requestType) {
        return json({ error: uncertain }, 502);
      }
      return json({ requestNo: data.requestNo }, 201);
    }
    void response.body?.cancel().catch(() => undefined);
    if (response.status === 401) return json({ error: signIn }, 401);
    if (response.status === 403) return json({ error: "This identity cannot submit this privacy request." }, 403);
    if (response.status === 429) return json({ error: "Please wait a moment before retrying." }, 429);
    if (response.status === 409) return json({ error: "This request reference was used with different details. Check your identity before retrying." }, 409);
    if (response.status === 404) return json({ error: "Privacy requests are unavailable right now." }, 503);
    return json({ error: uncertain }, 502);
  } catch {
    return json({ error: uncertain }, 502);
  }
}
