import { z } from "zod";

export const rasterImageTypes = z.enum(["image/jpeg", "image/png", "image/webp"]);
type ContentType = z.infer<typeof rasterImageTypes>;

function matchesType(bytes: Buffer, type: ContentType) {
  switch (type) {
    case "image/jpeg":
      return bytes.length >= 16 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9;
    case "image/png":
      return bytes.length >= 45 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
        bytes.toString("ascii", 12, 16) === "IHDR" && bytes.toString("ascii", bytes.length - 8, bytes.length - 4) === "IEND";
    case "image/webp":
      return bytes.length >= 16 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.readUInt32LE(4) + 8 === bytes.length &&
        bytes.toString("ascii", 8, 12) === "WEBP";
  }
}

export async function readRasterImage(source: Pick<Request, "headers" | "body">, maxBytes: number, allowJpegTrailer = false) {
  const contentType = rasterImageTypes.safeParse(source.headers.get("Content-Type")?.toLowerCase());
  const length = Number(source.headers.get("Content-Length"));
  if (!contentType.success || !source.body || !Number.isInteger(length) || length < 0 || length > maxBytes) return null;
  const reader = source.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.length;
      if (size > maxBytes) return null;
      chunks.push(chunk.value);
    }
  } catch {
    return null;
  } finally {
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
  if (length && length !== size) return null;
  let bytes = Buffer.concat(chunks, size);
  if (allowJpegTrailer && contentType.data === "image/jpeg" && !matchesType(bytes, "image/jpeg")) {
    const end = bytes.lastIndexOf(Buffer.from([0xff, 0xd9]));
    if (end >= 0) bytes = bytes.subarray(0, end + 2);
  }
  return matchesType(bytes, contentType.data) ? { bytes, contentType: contentType.data } : null;
}
