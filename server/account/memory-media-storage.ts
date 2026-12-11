import type { readMemoryContents } from "../../lib/memory-notes.ts";
import { signedMemoryAssetUrl } from "./memory-photo-storage.ts";

const contentTypes = new Map(Object.entries({
  mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", wav: "audio/wav", ogg: "audio/ogg", oga: "audio/ogg",
  mp4: "video/mp4", webm: "video/webm", ogv: "video/ogg",
}));
const maxBytes = 100 * 1024 * 1024;
const chunkBytes = 4 * 1024 * 1024;
const viewingCookie = "memora_memory_media_view";

export function readMediaViewCookie(request: Request) {
  const prefix = viewingCookie + "=";
  const cookies = request.headers.get("Cookie")?.split(";").map((entry) => entry.trim()).filter((entry) => entry.startsWith(prefix));
  return cookies?.length === 1 ? cookies[0].slice(prefix.length) : null;
}

export function memoryMediaCookie(path: string, secure: boolean, value: string, expiresAt: number) {
  return `${viewingCookie}=${value}; Path=${path}; Max-Age=${Math.max(0, Math.floor((expiresAt - Date.now()) / 1000))}; HttpOnly; SameSite=Strict${secure ? "; Secure" : ""}`;
}

export function sharedMemoryMedia(item: ReturnType<typeof readMemoryContents>["items"][number], cardId: string) {
  const { contentType: kind, assetKey, assetUrl } = item;
  if (item.status !== "ACTIVE" || (kind !== "AUDIO" && kind !== "VIDEO") || typeof assetKey !== "string") return;
  const prefix = `memories/${cardId}/`;
  if (!assetKey.startsWith(prefix) || !/^\d{13}-[a-f0-9]{8}\/[a-zA-Z0-9._-]+\.[a-zA-Z0-9]+$/.test(assetKey.slice(prefix.length))) return;
  const contentType = contentTypes.get(assetKey.split(".").at(-1)?.toLowerCase() ?? "");
  if (!contentType?.startsWith(kind.toLowerCase() + "/")) return;
  const url = signedMemoryAssetUrl(assetUrl, assetKey);
  if (url) return { key: assetKey, url, contentType, kind };
}

export function memoryMediaItems(contents: ReturnType<typeof readMemoryContents>, cardId: string) {
  return contents.items.slice().sort((a, b) => a.sortOrder - b.sortOrder).flatMap((item) => {
    const media = sharedMemoryMedia(item, cardId);
    const title = typeof item.title === "string" && item.title.length <= 400 && item.title.trim() ? item.title : undefined;
    return media ? [{ id: item.id, title, kind: media.kind }] : [];
  });
}

export async function openPrivateMemoryMedia(media: NonNullable<ReturnType<typeof sharedMemoryMedia>>,
  rawRange: string | null, signal: AbortSignal, limit = maxBytes) {
  const range = rawRange ? /^bytes=(\d{1,9})-(\d{1,9})?$/.exec(rawRange) : null;
  if (rawRange && (!range || Number(range[1]) >= limit || (range[2] && Number(range[2]) < Number(range[1])))) {
    return new Response(null, { status: 416, headers: { "Cache-Control": "private, no-store" } });
  }
  const start = range ? Number(range[1]) : 0;
  const end = Math.min(start + chunkBytes - 1, range?.[2] ? Number(range[2]) : limit - 1, limit - 1);
  const response = await fetch(media.url.href, { headers: range ? { Range: `bytes=${start}-${end}` } : undefined,
    credentials: "omit", redirect: "error", cache: "no-store", signal });
  const length = Number(response.headers.get("Content-Length"));
  const upstreamType = response.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  const contentRange = response.headers.get("Content-Range");
  const segment = contentRange && /^bytes (\d+)-(\d+)\/(\d+)$/.exec(contentRange);
  const rangeMatches = !range || (segment && Number(segment[1]) === start && Number(segment[2]) === start + length - 1 &&
    Number(segment[2]) <= end && Number(segment[3]) > Number(segment[2]) && Number(segment[3]) <= limit);
  if (response.status !== (range ? 206 : 200) || !response.body || !Number.isSafeInteger(length) || length <= 0 || length > limit ||
      response.headers.has("Content-Encoding") || (upstreamType !== media.contentType && upstreamType !== "application/octet-stream") || !rangeMatches) {
    void response.body?.cancel().catch(() => undefined);
    return;
  }
  return new Response(response.body, { status: response.status, headers: {
    "Cache-Control": "private, no-store", "Content-Type": media.contentType, "Content-Length": String(length),
    "Content-Disposition": "inline", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin", "Accept-Ranges": "bytes", ...(contentRange && { "Content-Range": contentRange }),
  } });
}
