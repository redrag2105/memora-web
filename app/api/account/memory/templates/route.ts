import { fetchFromGateway } from "../../../../../server/trusted-client-ip.ts";
import { z } from "zod";
import { readOwnedMemoryCard } from "../../../../../lib/memory-cards.ts";
import { memoryTemplateChange, memoryTemplateList, memoryTemplateReceipt } from "../../../../../lib/memory-templates.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { reviewMemoryEditAccess } from "../../../../../server/account/memory-edit-access.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";
import { readGuestOrdersBody } from "../../../../../server/guest/orders-http.ts";

const respond = (data: unknown, status = 200) => Response.json(data, {
  status, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
});

async function readTemplates(request: Request) {
  const config = getAccountConfig();
  if (!config) return respond({ error: "Memory templates are unavailable." }, 503);
  const url = new URL(request.url);
  const writing = request.method === "PUT";
  if (url.search || (writing && request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return respond({ error: "This request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: "Sign in again to continue." }, 401);
  const send = (path: string, change?: Omit<z.infer<typeof memoryTemplateChange>, "cardId" | "orderId">) => fetchFromGateway(config.baseUrl + path, {
    method: change === undefined ? "GET" : "PUT",
    headers: { Authorization: `Bearer ${session.accessToken}`, Accept: "application/json",
      ...(change && { "Content-Type": "application/json" }) },
    ...(change && { body: JSON.stringify(change) }),
    credentials: "omit", redirect: "error", cache: "no-store",
    signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]),
  });
  try {
    if (!writing) {
      const result = await send("/memory/templates");
      if (result.status === 404) return respond({ available: false });
      if (result.status === 401 || result.status === 403) return respond({ error: "You cannot list Memory templates." }, result.status);
      if (!result.ok) throw new Error("Template list unavailable");
      return respond({ available: true, options: z.object({ data: memoryTemplateList }).parse(await result.json()).data });
    }
    const input = memoryTemplateChange.safeParse(await readGuestOrdersBody(request, 1024)).data;
    if (!input) return respond({ error: "Choose a valid card and template." }, 400);
    const { cardId, orderId, ...change } = input;
    const path = `/memory/cards/${cardId}`;
    const current = await send(path);
    if (!current.ok) return respond({ error: "The Memory card could not be verified." }, [401, 403, 404].includes(current.status) ? current.status : 502);
    const card = readOwnedMemoryCard(await current.json(), cardId);
    if (!card || card.isLocked || !["ACTIVE", "PENDING"].includes(card.status)) {
      return respond({ error: "This Memory card cannot be edited." }, 409);
    }
    const editAccess = await reviewMemoryEditAccess(card, orderId, send);
    if (editAccess === "session-expired") return respond({ error: "Sign in to choose a Memory template." }, 401);
    if (editAccess !== "ready") {
      return respond({ error: "Open this ring from My Orders after its initial payment is confirmed." }, 409);
    }
    const signatureOnly = change.templateVersion === undefined && change.signatureVisible !== undefined;
    if (signatureOnly && change.templateId !== card.template?.id) {
      return respond({ error: "The selected template changed. Refresh the card before changing its signature." }, 409);
    }
    const applied = change.templateVersion !== undefined
      ? { ...change, signatureVisible: card.template?.signatureVisible ?? true } : change;
    const result = await send(path + "/template", applied);
    if (!result.ok) {
      if (result.status === 409) {
        const error = z.object({ code: z.string().optional(), message: z.string().optional() })
          .safeParse(await result.json().catch(() => undefined)).data;
        if ([error?.message, error?.code].some((value) => /^MEMORY_TEMPLATE_VERSION_CHANGED(?::[1-9]\d*)?$/.test(value ?? ""))) {
          return respond({ code: "MEMORY_TEMPLATE_VERSION_CHANGED", error: "This template was updated. Review the refreshed templates before choosing again." }, 409);
        }
      }
      return respond({ error: "The card or template is unavailable. Reopen the card before trying again." },
        [400, 401, 403, 404, 409].includes(result.status) ? result.status : 502);
    }
    const { data } = z.object({ data: memoryTemplateReceipt.extend({ cardId: z.uuid() }) }).parse(await result.json());
    const signatureVisible = data.signatureVisible ?? data.template?.signatureVisible;
    const expectedVersion = change.templateVersion ?? (signatureOnly ? card.template?.templateVersion : undefined);
    if (data.cardId !== cardId || (data.template?.id ?? null) !== change.templateId ||
        (expectedVersion !== undefined && data.template?.templateVersion !== expectedVersion) ||
        (applied.signatureVisible !== undefined && signatureVisible !== applied.signatureVisible) ||
        (data.signatureVisible !== undefined && data.template?.signatureVisible !== undefined &&
          data.signatureVisible !== data.template.signatureVisible)) throw new Error("Unexpected template receipt");
    return respond({ template: data.template, signatureVisible });
  } catch {
    return respond({ error: writing ? "The change could not be verified. Reopen the card to check its current template." : "Memory templates could not be loaded." }, 502);
  }
}

export const GET = readTemplates;
export const PUT = readTemplates;
