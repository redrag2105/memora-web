import { z } from "zod";

const versionId = z.string().regex(/^v\d{1,4}$/);
const artworkResponse = z.object({
  statusCode: z.literal(200),
  data: z.object({
    status: z.literal("READY"),
    currentVersionId: versionId.nullish(),
    acceptedVersionId: versionId.nullish(),
    versions: z.array(z.object({ versionId, createdAt: z.iso.datetime({ offset: true }) })).min(1).max(10),
  }),
});

export function readFingerprintArtworkBinding(payload: unknown) {
  const artwork = artworkResponse.safeParse(payload).data?.data;
  if (!artwork) return null;
  const selected = artwork.acceptedVersionId ?? artwork.currentVersionId;
  const matches = artwork.versions.filter((version) => version.versionId === selected);
  if (matches.length !== 1) return null;

  // Acceptance can select an older version, so its ID alone cannot identify the state.
  return { ...matches[0], accepted: artwork.acceptedVersionId != null };
}
