import type { MemorySignatureArtwork, MemorySignatureView, MemoryTemplate } from "../../lib/memory-templates.ts";
import { signedMemoraStorageAssetUrl } from "./memory-photo-storage.ts";

const maxBytes = 2 * 1024 * 1024;
const part = "[a-z0-9_-]{1,100}";
const pathPattern = new RegExp(`^/memora-personalization/personalization/(fingerprint|soundwave)/${part}/(?:selected|rings)/${part}/(?:${part}/){0,7}${part}\\.svg$`);
const elements = "(?:svg|g|path|rect|circle|ellipse|line|polyline|polygon|title|desc)";
const tag = new RegExp(`^</?${elements}(?=[\\s/>])(?:\\s+[\\w:-]+\\s*=\\s*(?:"[^"<]*"|'[^'<]*'))*\\s*/?>$`);

export function memorySignatureAsset(template: MemoryTemplate | null | undefined, artwork: MemorySignatureArtwork | undefined, accessExpiresAt: number,
  audience: "shared" | "owner" = "shared") {
  if (!template || (audience === "shared" && template.signatureVisible !== true) || !artwork) return;
  const url = URL.parse(artwork.svgUrl);
  const pathname = url?.pathname ?? "";
  const match = pathPattern.exec(pathname);
  const expiresAt = Date.parse(artwork.expiresAt);
  const now = Date.now();
  if (!match || match[1] !== artwork.kind.toLowerCase() || expiresAt <= now || expiresAt > now + 910_000) return;
  const signed = signedMemoraStorageAssetUrl(artwork.svgUrl, pathname);
  if (!signed) return;
  const stamp = signed.searchParams.get("X-Amz-Date") ?? "";
  const signedAt = Date.parse(`${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}T${stamp.slice(9, 11)}:${stamp.slice(11, 13)}:${stamp.slice(13, 15)}Z`);
  const expiry = Math.min(expiresAt, accessExpiresAt, signedAt + Number(signed.searchParams.get("X-Amz-Expires")) * 1000);
  if (expiry <= now) return;
  const view: MemorySignatureView = { kind: artwork.kind, expiresAt: expiry };
  return { signed, view, binding: `${template.id}/${template.templateVersion}/${artwork.kind}/${pathname}` };
}

export async function readMemorySignature(asset: NonNullable<ReturnType<typeof memorySignatureAsset>>, signal: AbortSignal) {
  const response = await fetch(asset.signed.href, { cache: "no-store", credentials: "omit", redirect: "error", signal });
  if (!response.body) return;
  if (response.status !== 200 || response.headers.get("Content-Type")?.split(";")[0].trim() !== "image/svg+xml" ||
      Number(response.headers.get("Content-Length")) > maxBytes) {
    await response.body.cancel().catch(() => undefined);
    return;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) return;
      chunks.push(value);
    }
    if (asset.view.expiresAt <= Date.now()) return;
    const value = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks))
      .replace(/^\s*<\?xml\s[^<>]*\?>/, "").replace(/<!--[\s\S]*?-->/g, "").trim();
    if (!/^<svg\s/.test(value) || !value.endsWith("</svg>") ||
        /[&]|(?:^|\s)(?:on[\w:-]+|[\w-]*:?href|style|xml:base)\s*=|url\s*\(/i.test(value) ||
        value.match(/<[^>]*>/g)?.some((element) => !tag.test(element)) || /[<>]/.test(value.replace(/<[^>]*>/g, ""))) return;
    return value;
  } catch { return; }
  finally {
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

export function privateMemorySignatureResponse(svg: string) {
  return new Response(svg, { headers: {
    "Content-Type": "image/svg+xml", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox", "Cross-Origin-Resource-Policy": "same-origin",
    "Referrer-Policy": "no-referrer",
  } });
}
