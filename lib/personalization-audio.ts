import { z } from "zod";

export const privateRecording = z.object({
  url: z.url().refine((value) => {
    const uri = new URL(value);
    return uri.protocol === "https:" && !uri.username && !uri.password && !uri.hash;
  }),
  expiresAt: z.number().int().positive(),
});

export function readPrivateRecording(payload: unknown, orderId: string, sourceId: string, origin: string | null | undefined, now = Date.now()) {
  const value = z.object({ statusCode: z.literal(200), data: z.object({ rawAudioUrl: z.url().optional().nullable() }) })
    .safeParse(payload).data?.data.rawAudioUrl;
  if (!value || !origin) return;
  const url = new URL(value);
  const key = `/memora-personalization/personalization/soundwave/${orderId}/uploads/${sourceId}/raw.`;
  if (url.origin !== origin || !url.pathname.startsWith(key) || !/^(wav|mp3|m4a|aac)$/.test(url.pathname.slice(key.length)) ||
      !/^[a-f0-9]{64}$/i.test(url.searchParams.get("X-Amz-Signature") ?? "")) return;
  const issued = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(url.searchParams.get("X-Amz-Date") ?? "");
  const seconds = Number(url.searchParams.get("X-Amz-Expires"));
  if (!issued || !Number.isInteger(seconds) || seconds <= 0 || seconds > 300) return;
  const expiresAt = Date.parse(`${issued[1]}-${issued[2]}-${issued[3]}T${issued[4]}:${issued[5]}:${issued[6]}Z`) + seconds * 1000;
  if (expiresAt <= now || expiresAt > now + 305_000) return;
  return privateRecording.safeParse({ url: value, expiresAt }).data;
}
