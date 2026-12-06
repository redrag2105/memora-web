import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { z } from "zod";
import { readMemoryNotes } from "../../lib/memory-notes.ts";
import { memoryInvitationToken, memoryRecipientCommand } from "../../lib/memory-recipient.ts";
import { getAccountConfig } from "../account/config.ts";
import { readGuestOrdersBody } from "./orders-http.ts";

const browserSessionSeconds = 30 * 24 * 60 * 60;
const invitationSeconds = 15 * 60;
const noteViewSeconds = 15 * 60;
const accessCookie = "memora_memory_recipient";
const invitationCookie = "memora_memory_invitation";
const cookiePath = "/api/memory/invitation";
const privateHeaders = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const unavailable = { state: "unavailable" };
const offline = "Shared Memory is temporarily unavailable. Try again shortly.";
const inviteTimestamps = { expiresAt: z.int().positive() };
const maskedEmail = z.string().max(254).regex(/^[^\s@]\*\*\*@[^\s@]+$/u);
const sessionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("invite"), token: memoryInvitationToken, ...inviteTimestamps }),
  z.object({ kind: z.literal("code"), token: memoryInvitationToken, ...inviteTimestamps,
    challengeId: z.uuid(), maskedEmail, codeExpiresAt: z.int().positive(), retryAt: z.int().positive() }),
  z.object({ kind: z.literal("access"), accessSessionId: z.uuid(), cardId: z.uuid(), expiresAt: z.int().positive() }),
]);
type Session = z.output<typeof sessionSchema>;
type Access = Extract<Session, { kind: "access" }>;

const codeReceipt = z.object({ statusCode: z.literal(202), data: z.object({
  challengeId: z.uuid(), maskedEmail, expiresInSeconds: z.int().positive().max(300), retryAfterSeconds: z.int().nonnegative().max(86_400).default(0),
}) });
const redeemReceipt = z.object({ statusCode: z.literal(200), data: z.object({ accessSessionId: z.uuid(), memoryCardId: z.uuid() }) });
const unlockReceipt = z.object({ statusCode: z.literal(200), data: z.object({
  unlockToken: memoryInvitationToken, expiresInSeconds: z.int().positive().max(noteViewSeconds),
}) });
const contentReceipt = z.object({ statusCode: z.literal(200), data: z.object({ status: z.literal("ACTIVE"), cardId: z.uuid() }) });
const pinRequired = z.object({ message: z.literal("MEMORY_UNLOCK_REQUIRED") });

function cookie(name: typeof accessCookie | typeof invitationCookie, record: Session | null, secret: Buffer, secure: boolean) {
  let value = "";
  if (record) {
    const nonce = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", secret, nonce).setAAD(Buffer.from(`${name}:v1`));
    value = Buffer.concat([nonce, cipher.update(JSON.stringify(record)), cipher.final(), cipher.getAuthTag()]).toString("base64url");
  }
  const age = record ? Math.max(0, Math.floor((record.expiresAt - Date.now()) / 1000)) : 0;
  return `${name}=${value}; Path=${cookiePath}; Max-Age=${age}; HttpOnly${secure ? "; Secure" : ""}; SameSite=Lax`;
}

function readCookie(name: typeof accessCookie | typeof invitationCookie, header: string | null, secret: Buffer): Session | undefined {
  const prefix = `${name}=`;
  const found = header?.split(";").map((pair) => pair.trim()).filter((pair) => pair.startsWith(prefix));
  if (found?.length !== 1) return;
  const value = found[0].slice(prefix.length);
  if (!/^[A-Za-z0-9_-]{30,650}$/.test(value)) return;
  const bytes = Buffer.from(value, "base64url");
  if (bytes.toString("base64url") !== value) return;
  try {
    const decipher = createDecipheriv("aes-256-gcm", secret, bytes.subarray(0, 12)).setAAD(Buffer.from(`${name}:v1`)).setAuthTag(bytes.subarray(-16));
    const plaintext = Buffer.concat([decipher.update(bytes.subarray(12, -16)), decipher.final()]);
    const record = sessionSchema.parse(JSON.parse(plaintext.toString("utf8")));
    return record.expiresAt > Date.now() ? record : undefined;
  } catch {
    return;
  }
}

export function enterMemoryInvitation(request: Request) {
  const config = getAccountConfig();
  const url = new URL(request.url);
  const secure = (config?.origin ?? url.origin).startsWith("https:");
  const token = url.searchParams.size === 1 ? memoryInvitationToken.safeParse(url.searchParams.get("token")).data : undefined;
  const headers = new Headers({ ...privateHeaders, Location: "/memory/invitation" });
  if (config) headers.set("Set-Cookie", cookie(invitationCookie,
    token ? { kind: "invite", token, expiresAt: Date.now() + invitationSeconds * 1000 } : null, config.secret, secure));
  return new Response(null, { status: 303, headers });
}

export async function memoryRecipient(request: Request) {
  const config = getAccountConfig();
  const url = new URL(request.url);
  const origin = config?.origin ?? url.origin;
  const secure = origin.startsWith("https:");
  function respond(data: unknown, status = 200, update?: { access?: Access | null; invitation?: Exclude<Session, Access> | null }) {
    const headers = new Headers(privateHeaders);
    if (config && update?.access !== undefined) headers.append("Set-Cookie", cookie(accessCookie, update.access, config.secret, secure));
    if (config && update?.invitation !== undefined) headers.append("Set-Cookie", cookie(invitationCookie, update.invitation, config.secret, secure));
    return Response.json(data, { status, headers });
  }
  if (!config) return respond(unavailable);
  const { baseUrl, secret } = config;
  const reading = request.method === "GET";
  if (!reading && (url.search || request.headers.get("Origin") !== origin)) return respond({ error: "This request could not be verified." }, 403);
  if (request.method === "DELETE") return respond(unavailable, 200, { access: null, invitation: null });
  const notes = reading && url.searchParams.size === 1 && url.searchParams.get("view") === "notes";
  if (reading && url.search && !notes) return respond({ error: "Open the shared Memory page to continue." }, 400);
  const cookies = request.headers.get("Cookie");
  const current = readCookie(accessCookie, cookies, secret);
  const pending = readCookie(invitationCookie, cookies, secret);
  const access = current?.kind === "access" ? current : undefined;
  const invitation = pending && pending.kind !== "access" ? pending : undefined;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]);

  function send(path: string, body?: object, unlockToken?: string) {
    signal.throwIfAborted();
    return fetch(`${baseUrl}/memory${path}`, {
      method: body ? "POST" : "GET", body: body && JSON.stringify(body), cache: "no-store", credentials: "omit", redirect: "error", signal,
      headers: { Accept: "application/json", ...(body && { "Content-Type": "application/json" }),
        ...(unlockToken && { "X-Memory-Unlock": unlockToken }) },
    });
  }

  // A view finishing in another tab must never restore a session after End access or replace a newly accepted invitation.
  async function show(access: Access, unlockToken?: string, expiresAt = Date.now() + noteViewSeconds * 1000) {
    if (access.expiresAt <= Date.now()) return respond(unavailable);
    const response = await send(`/access/${access.accessSessionId}`, undefined, unlockToken);
    if (response.status === 403) {
      const locked = pinRequired.safeParse(await response.json().catch(() => null)).success;
      return locked && access.expiresAt > Date.now() ? respond({ state: "locked" }) : respond(unavailable);
    }
    if ([400, 401, 404, 410].includes(response.status)) return respond(unavailable);
    if (response.status !== 200) return respond({ error: offline }, 502);
    const payload: unknown = await response.json();
    if (contentReceipt.parse(payload).data.cardId !== access.cardId) throw new Error("Unexpected Memory card");
    const visible = readMemoryNotes(payload, access.cardId);
    if (access.expiresAt <= Date.now()) return respond(unavailable);
    if (expiresAt <= Date.now()) return respond({ state: "locked" });
    return respond({ state: "ready", notes: visible.notes, expiresAt: Math.min(expiresAt, access.expiresAt) });
  }

  const previousView = access ? { state: "verified" } : unavailable;
  function finishInvitation() {
    return respond(previousView, 200, { invitation: null });
  }

  if (reading && !invitation) {
    if (!access || !notes) return respond(previousView);
    try { return await show(access); } catch { return respond({ error: offline }, 502); }
  }
  if (reading && invitation) {
    if (invitation.kind === "code" && invitation.codeExpiresAt > Date.now()) {
      return respond({ state: "code", maskedEmail: invitation.maskedEmail, expiresAt: invitation.codeExpiresAt, retryAt: invitation.retryAt });
    }
    return respond({ state: "invitation" });
  }

  const input = memoryRecipientCommand.safeParse(await readGuestOrdersBody(request, 512)).data;
  if (!input) return respond({ error: "Use the shared Memory page to continue." }, 400);
  if (input.action === "dismiss-invitation") return finishInvitation();
  if (input.action === "unlock") {
    if (!access || invitation) return respond({ error: "Verify this invitation before unlocking Memory." }, 409);
    try {
      const startedAt = Date.now();
      const response = await send(`/access/${access.accessSessionId}/unlock`, { pin: input.pin });
      if (response.status === 400) return respond({ error: "The Memory PIN was rejected." }, 422);
      if ([401, 404, 410].includes(response.status)) return respond(unavailable);
      // A lock and a revoked grant may both return 403. The exact content read distinguishes them.
      if (response.status === 403 || response.status === 409) return await show(access);
      if (response.status === 429) return respond({ error: "Wait before entering another PIN." }, 429);
      if (response.status !== 200) return respond({ error: offline }, 502);
      const result = unlockReceipt.parse(await response.json()).data;
      return await show(access, result.unlockToken, startedAt + result.expiresInSeconds * 1000);
    } catch {
      return respond({ error: offline }, 502);
    }
  }
  if (!invitation || invitation.expiresAt <= Date.now()) return respond({ error: "Reopen your invitation email to continue." }, 409, { invitation: null });

  if (input.action === "challenge") {
    const now = Date.now();
    if (invitation.kind === "code" && invitation.retryAt > now) return respond({ error: "Wait before requesting a new code." }, 429);
    try {
      const response = await send("/invitations/challenge", { invitationToken: invitation.token });
      if (response.status === 429) return respond({ error: "Wait before requesting a new code." }, 429);
      if ([400, 401, 403, 404, 410].includes(response.status)) return finishInvitation();
      if (response.status !== 202) return respond({ error: "Could not confirm that an email was sent. Wait before trying again." }, 502);
      const data = codeReceipt.parse(await response.json()).data;
      const codeExpiresAt = Math.min(invitation.expiresAt, now + data.expiresInSeconds * 1000);
      const retryAt = now + data.retryAfterSeconds * 1000;
      return respond({ state: "code", maskedEmail: data.maskedEmail, expiresAt: codeExpiresAt, retryAt }, 202, {
        invitation: { kind: "code", token: invitation.token, expiresAt: invitation.expiresAt, challengeId: data.challengeId,
          maskedEmail: data.maskedEmail, codeExpiresAt, retryAt },
      });
    } catch {
      return respond({ error: "Could not confirm that an email was sent. Wait before trying again." }, 502);
    }
  }

  if (invitation.kind !== "code" || invitation.codeExpiresAt <= Date.now()) return respond({ error: "Request a new verification code." }, 409);
  const uncertain = () => respond({ code: "uncertain", error: "We could not confirm access. Ask the owner to send a new invitation." }, 502, { invitation: null });
  try {
    const response = await send("/invitations/redeem", { invitationToken: invitation.token, challengeId: invitation.challengeId, otp: input.otp });
    if (response.status === 401) return respond({ error: "The verification code is incorrect or expired." }, 422);
    if (response.status === 429) return respond({ error: "Too many attempts. Request a new code after the wait." }, 429, {
      invitation: { kind: "invite", token: invitation.token, expiresAt: invitation.expiresAt },
    });
    if ([400, 403, 404, 410].includes(response.status)) return finishInvitation();
    if (response.status !== 200) return uncertain();
    const { accessSessionId, memoryCardId } = redeemReceipt.parse(await response.json()).data;
    return respond({ state: "verified" }, 200, {
      access: { kind: "access", accessSessionId, cardId: memoryCardId, expiresAt: Date.now() + browserSessionSeconds * 1000 }, invitation: null,
    });
  } catch {
    return uncertain();
  }
}
