import { z } from "zod";
import { listPublicRingTemplates, publicRingAssetKey, readPublicRingModelUrl } from "./catalog/public-catalog.ts";
import { sharedRingToken } from "./design-code-actions.ts";

const name = z.string().trim().min(1).max(150);
const assetKey = z.string().max(250).transform((key) => publicRingAssetKey(key));
const date = z.iso.datetime({ offset: true });
const snapshot = z.object({
  templateCode: z.string().regex(/^[A-Z0-9_-]{1,80}$/i),
  templateName: name, materialName: name, ringSize: z.number().positive(),
  glbAssetKey: assetKey.optional().catch(undefined),
  gemstones: z.array(z.object({ slotNumber: z.int().nonnegative(), gemstoneOptionId: z.uuid() })).max(30).default([]),
});
const receipt = z.object({ statusCode: z.literal(200), data: z.object({
  shareToken: sharedRingToken, status: z.literal("ACTIVE"), expiresAt: date, createdAt: date,
  ringDesignDraftId: z.uuid(), ringTemplateId: z.never().optional(), sanitizedSnapshot: snapshot,
}) });
type Read = (path: string) => Promise<unknown>;

export async function loadSharedRingPreview(token: unknown, read: Read, now?: number) {
  const parsed = sharedRingToken.safeParse(token);
  if (!parsed.success) return null;
  const data = receipt.safeParse(await read(`/shares/${parsed.data}`)).data?.data;
  if (!data || data.shareToken !== parsed.data || Date.parse(data.expiresAt) <= (now ?? Date.now()) ||
      Date.parse(data.createdAt) >= Date.parse(data.expiresAt)) return null;
  const { templateCode, templateName, materialName, ringSize, gemstones, glbAssetKey } = data.sanitizedSnapshot;
  if (new Set(gemstones.map(({ slotNumber }) => slotNumber)).size !== gemstones.length) return null;
  return { templateCode, templateName, materialName, ringSize, gemstoneCount: gemstones.length, modelAssetKey: glbAssetKey };
}

export async function resolveSharedRingModel(preview: NonNullable<Awaited<ReturnType<typeof loadSharedRingPreview>>>, read: Read) {
  if (!preview.modelAssetKey) return undefined;
  const ring = (await listPublicRingTemplates(read)).find(({ templateCode }) => templateCode === preview.templateCode);
  return ring && readPublicRingModelUrl(ring, read, preview.modelAssetKey);
}
