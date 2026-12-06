import { z } from "zod";

const id = z.uuid().transform((value) => value.toLowerCase());
const time = z.iso.datetime({ offset: true });
const qrToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const claimHandbackHeader = "X-Claim-Handback";
export const accountClaimHandbackSchema = z.discriminatedUnion("state", [
  z.object({ claimId: id, state: z.literal("ready"), expiresAt: time, qrToken }),
  z.object({ claimId: id, state: z.literal("verified"), verifiedAt: time, expiresAt: time.optional() }),
  z.object({ claimId: id, state: z.literal("unavailable") }),
]);

const upstreamSession = z.object({
  statusCode: z.literal(200),
  data: z.object({ claimId: id, sessionId: id, status: z.enum(["CREATED", "VERIFIED"]),
    expiresAt: time, qrToken: qrToken.optional(), verifiedAt: time.optional(), verificationExpiresAt: time.optional() }),
});

export function readAccountClaimHandback(payload: unknown, claimId: string, now = Date.now()): z.infer<typeof accountClaimHandbackSchema> {
  const { data } = upstreamSession.parse(payload);
  if (data.claimId !== claimId) throw new Error("Unexpected handback claim");
  if (data.status === "CREATED") {
    if (Date.parse(data.expiresAt) <= now) return { claimId, state: "unavailable" };
    if (!data.qrToken || data.verifiedAt || data.verificationExpiresAt) throw new Error("Invalid active handback code");
    return { claimId, state: "ready", qrToken: data.qrToken, expiresAt: data.expiresAt };
  }

  const { verifiedAt, verificationExpiresAt } = data;
  if (!verifiedAt || Date.parse(verifiedAt) > now) throw new Error("Invalid handback verification time");
  if (verificationExpiresAt && Date.parse(verificationExpiresAt) <= now) return { claimId, state: "unavailable" };
  return { claimId, state: "verified", verifiedAt, ...(verificationExpiresAt && { expiresAt: verificationExpiresAt }) };
}
