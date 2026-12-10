import { fetchFromGateway } from "../../../../../server/trusted-client-ip.ts";
import { z } from "zod";
import { readOwnedMemoryCard } from "../../../../../lib/memory-cards.ts";
import { memoryTemplate, memoryTemplateList } from "../../../../../lib/memory-templates.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";
import { readGuestOrdersBody } from "../../../../../server/guest/orders-http.ts";

const change = z.strictObject({ cardId: z.uuid(), templateId: z.uuid().nullable() });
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
  const send = (path: string, template?: string | null) => fetchFromGateway(config.baseUrl + path, {
    method: template === undefined ? "GET" : "PUT",
    headers: { Authorization: `Bearer ${session.accessToken}`, Accept: "application/json",
      ...(template !== undefined && { "Content-Type": "application/json" }) },
    ...(template !== undefined && { body: JSON.stringify({ templateId: template }) }),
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
    const input = change.safeParse(await readGuestOrdersBody(request, 1024)).data;
    if (!input) return respond({ error: "Choose a valid card and template." }, 400);
    const path = `/memory/cards/${input.cardId}`;
    const current = await send(path);
    if (!current.ok) return respond({ error: "The Memory card could not be verified." }, [401, 403, 404].includes(current.status) ? current.status : 502);
    const card = readOwnedMemoryCard(await current.json(), input.cardId);
    if (!card || card.isLocked || !["ACTIVE", "PENDING"].includes(card.status)) {
      return respond({ error: "This Memory card cannot be edited." }, 409);
    }
    const result = await send(path + "/template", input.templateId);
    if (!result.ok) return respond({ error: "The card or template is unavailable. Reopen the card before trying again." },
      [400, 401, 403, 404, 409].includes(result.status) ? result.status : 502);
    const { data } = z.object({ data: z.object({ cardId: z.uuid(), template: memoryTemplate.nullable() }) }).parse(await result.json());
    if (data.cardId !== input.cardId || (data.template?.id ?? null) !== input.templateId) throw new Error("Wrong card or template");
    return respond({ template: data.template });
  } catch {
    return respond({ error: writing ? "The change could not be verified. Reopen the card to check its current template." : "Memory templates could not be loaded." }, 502);
  }
}

export const GET = readTemplates;
export const PUT = readTemplates;
