import { z } from "zod";
import { trustedGatewayHeaders } from "../../../../../server/trusted-client-ip.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";

type Context = { params: Promise<{ segments?: string[] }> };
const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const failure = (status: number) => Response.json({ error: "Notifications could not be loaded." }, { status, headers });
const id = z.uuid();
const cursor = z.string().regex(/^[A-Za-z0-9_-]{1,200}$/);
const time = z.iso.datetime({ offset: true });
const count = z.int().nonnegative();
const entry = z.object({
  notificationId: id, notificationType: z.string().max(120), title: z.string().max(500),
  body: z.string().max(10_000), actionPath: z.string().max(1024).nullish(),
  referenceType: z.string().max(120).nullish(), referenceId: z.string().max(128).nullish(),
  createdAt: time, readAt: time.nullish(),
});
const list = z.object({ data: z.array(entry).max(20), meta: z.object({ nextCursor: cursor.nullish(), unreadCount: count }) });
const envelope = (shape: z.ZodType) => z.object({ data: shape });

async function proxy(request: Request, context: Context) {
  const { segments = [] } = await context.params;
  const [first, second] = segments;
  const recordId = id.safeParse(first).data;
  const method = request.method;
  const reading = method === "GET";
  const isList = reading && !segments.length;
  const isStream = reading && first === "stream" && segments.length === 1;
  const isCount = reading && first === "unread-count" && segments.length === 1;
  const isOne = reading && !!recordId && segments.length === 1;
  const isAll = method === "PATCH" && first === "read-all" && segments.length === 1;
  const isMark = method === "PATCH" && !!recordId && segments.length === 2 && (second === "read" || second === "unread");
  const isDelete = method === "DELETE" && !!recordId && segments.length === 1;
  if (!isList && !isStream && !isCount && !isOne && !isAll && !isMark && !isDelete) return failure(404);
  const config = getAccountConfig();
  if (!config) return failure(503);
  if (!reading && (!config.origin || request.headers.get("origin") !== config.origin)) return failure(403);
  const session = readAccountSessionCookie(request.headers.get("cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return failure(401);
  const { accessToken } = session;
  const query = new URL(request.url).searchParams;
  const pageQuery = new URLSearchParams({ limit: "20" });
  if (isList) {
    for (const [key, value] of query) {
      if (query.getAll(key).length !== 1) return failure(400);
      if (key === "cursor" && cursor.safeParse(value).success) pageQuery.set(key, value);
      else if (key === "status" && (value === "read" || value === "unread")) pageQuery.set(key, value);
      else return failure(400);
    }
  } else if (query.size) return failure(400);

  const path = isList ? "?" + pageQuery : "/" + segments.join("/");
  try {
    const upstream = await fetch(config.baseUrl + "/notifications" + path, {
      method, cache: "no-store", redirect: "error", credentials: "omit",
      headers: { Accept: isStream ? "text/event-stream" : "application/json", Authorization: "Bearer " + accessToken,
        ...await trustedGatewayHeaders(request.headers) },
      signal: isStream ? request.signal : AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]),
    });
    if (!upstream.ok) {
      void upstream.body?.cancel().catch(() => undefined);
      return failure([400, 401, 403, 404, 409, 429].includes(upstream.status) ? upstream.status : 502);
    }
    if (isStream) {
      if (!upstream.body || !upstream.headers.get("content-type")?.startsWith("text/event-stream")) {
        void upstream.body?.cancel().catch(() => undefined);
        return failure(502);
      }
      return new Response(upstream.body, { headers: { ...headers, "Content-Type": "text/event-stream", "X-Accel-Buffering": "no" } });
    }
    if (isDelete) return upstream.status === 204 ? new Response(null, { status: 204, headers }) : failure(502);
    const schema = isList ? list : isCount ? envelope(z.object({ unreadCount: count })) :
      isAll ? envelope(z.object({ markedCount: count })) : envelope(entry);
    return Response.json(schema.parse(await upstream.json()), { headers });
  } catch {
    return failure(502);
  }
}

export const GET = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
