import { z } from "zod";
import { readMemoryContents } from "../../lib/memory-notes.ts";
import { projectMemoryPresentation } from "../../lib/memory-kit-contents.ts";
import { memoryLayout } from "../../lib/memory-kit.ts";
import { memorySignatureAsset, privateMemorySignatureResponse, readMemorySignature } from "../account/memory-signature-storage.ts";
import { memoryInvitationToken, memoryRecipientCommand } from "../../lib/memory-recipient.ts";
import { getAccountConfig } from "../account/config.ts";
import { memoryPhotoItems, privateMemoryPhotoResponse, readPrivateMemoryPhoto, sharedMemoryPhoto } from "../account/memory-photo-storage.ts";
import { openMemoryView, sealMemoryView } from "../account/memory-view-token.ts";
import { memoryMediaCookie, memoryMediaItems, openPrivateMemoryMedia, readMediaViewCookie, sharedMemoryMedia } from "../account/memory-media-storage.ts";
import { readGuestOrdersBody } from "./orders-http.ts";
import { memoryArTarget, memoryTemplate } from "../../lib/memory-templates.ts";
import { trustedGatewayHeaders } from "../trusted-client-ip.ts";
import { memoryArStoragePair, memoryArTargetStatus, readMemoryArImage } from "./memory-ar-target.ts";

const browserSessionSeconds = 30 * 24 * 60 * 60;
const invitationSeconds = 15 * 60;
const noteViewSeconds = 15 * 60;
const accessCookie = "memora_memory_recipient";
const invitationCookie = "memora_memory_invitation";
const cookiePath = "/api/memory/invitation";
const photoViewScope = "memora-memory-recipient-photos:v1";
const arViewScope = "memora-memory-recipient-ar:v1";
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
const photoView = z.object({
  accessSessionId: z.uuid(), cardId: z.uuid(), expiresAt: z.int().positive(),
  unlockToken: memoryInvitationToken.optional(),
});
const arView = photoView.extend({ key: z.string().max(180) });

const codeReceipt = z.object({ statusCode: z.literal(202), data: z.object({
  challengeId: z.uuid(), maskedEmail, expiresInSeconds: z.int().positive().max(300), retryAfterSeconds: z.int().nonnegative().max(86_400).default(0),
}) });
const redeemReceipt = z.object({ statusCode: z.literal(200), data: z.object({ accessSessionId: z.uuid(), memoryCardId: z.uuid() }) });
const unlockReceipt = z.object({ statusCode: z.literal(200), data: z.object({
  unlockToken: memoryInvitationToken, expiresInSeconds: z.int().positive().max(noteViewSeconds),
}) });
const contentReceipt = z.object({ statusCode: z.literal(200), data: z.object({ status: z.literal("ACTIVE"), cardId: z.uuid(),
  template: memoryTemplate.nullish().catch(undefined), arTarget: memoryArTarget.nullish().catch(undefined), }) });
const pinRequired = z.object({ message: z.literal("MEMORY_UNLOCK_REQUIRED") });

function cookie(name: typeof accessCookie | typeof invitationCookie, record: Session | null, secret: Buffer, secure: boolean) {
  const value = record ? sealMemoryView(record, secret, `${name}:v1`) : "";
  const age = record ? Math.max(0, Math.floor((record.expiresAt - Date.now()) / 1000)) : 0;
  return `${name}=${value}; Path=${cookiePath}; Max-Age=${age}; HttpOnly${secure ? "; Secure" : ""}; SameSite=Lax`;
}

function readCookie(name: typeof accessCookie | typeof invitationCookie, header: string | null, secret: Buffer): Session | undefined {
  const prefix = `${name}=`;
  const found = header?.split(";").map((pair) => pair.trim()).filter((pair) => pair.startsWith(prefix));
  if (found?.length !== 1) return;
  const record = sessionSchema.safeParse(openMemoryView(found[0].slice(prefix.length), secret, `${name}:v1`)).data;
  return record && record.expiresAt > Date.now() ? record : undefined;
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
  const openApp = reading && url.searchParams.size === 1 && url.searchParams.get("open") === "app";
  const arTarget = reading && url.searchParams.size === 1 && url.searchParams.get("view") === "ar-target";
  const arStatus = reading && url.searchParams.size === 1 && url.searchParams.get("view") === "ar-status";
  const arAccess = reading && url.searchParams.size === 1 && url.searchParams.get("view") === "ar-access";
  const signature = reading && url.searchParams.size === 1 && url.searchParams.get("signature") === "1";
  const photoId = reading && url.searchParams.size === 1 ? z.uuid().safeParse(url.searchParams.get("photo")).data : undefined;
  const mediaId = reading && url.searchParams.size === 1 ? z.uuid().safeParse(url.searchParams.get("media")).data : undefined;
  if (reading && url.search && !notes && !photoId && !mediaId && !openApp && !arTarget && !arStatus && !arAccess && !signature) {
    return respond({ error: "Open the shared Memory page to continue." }, 400);
  }
  const cookies = request.headers.get("Cookie");
  const current = readCookie(accessCookie, cookies, secret);
  const pending = readCookie(invitationCookie, cookies, secret);
  const access = current?.kind === "access" ? current : undefined;
  const invitation = pending && pending.kind !== "access" ? pending : undefined;
  function currentArView() {
    const view = arView.safeParse(openMemoryView(request.headers.get("X-Memory-AR-View"), secret, arViewScope)).data;
    return access && !invitation && view && view.expiresAt > Date.now() &&
      view.accessSessionId === access.accessSessionId && view.cardId === access.cardId ? view : undefined;
  }
  if (openApp) {
    const location = invitation ? `memora://memory/invitations/${invitation.token}` : "/memory/invitation";
    return new Response(null, { status: 303, headers: { ...privateHeaders, Location: location } });
  }
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]);

  async function send(path: string, body?: object, unlockToken?: string) {
    signal.throwIfAborted();
    return fetch(`${baseUrl}/memory${path}`, {
      method: body ? "POST" : "GET", body: body && JSON.stringify(body), cache: "no-store", credentials: "omit", redirect: "error", signal,
      headers: { Accept: "application/json", ...await trustedGatewayHeaders(request.headers), ...(body && { "Content-Type": "application/json" }),
        ...(unlockToken && { "X-Memory-Unlock": unlockToken }) },
    });
  }

  async function contents(response: Response, cardId: string) {
    const payload: unknown = await response.json();
    const { data } = contentReceipt.parse(payload);
    if (data.cardId !== cardId) throw new Error("Unexpected Memory card");
    return { ...readMemoryContents(payload, cardId), template: data.template, arTarget: memoryArStoragePair(data.arTarget) };
  }

  if (arTarget || arStatus || arAccess) {
    const view = currentArView();
    if (!access || !view) return respond(unavailable, 404);
    const selected = { access, view };
    async function currentTarget() {
      const response = await send(`/access/${selected.access.accessSessionId}`, undefined, selected.view.unlockToken);
      if (response.status !== 200) {
        void response.body?.cancel().catch(() => undefined);
        if (arAccess && (response.status === 429 || response.status >= 500)) throw new Error("AR access check unavailable");
        return;
      }
      const target = (await contents(response, selected.access.cardId)).arTarget;
      return target?.key === selected.view.key ? target : undefined;
    }
    try {
      const target = await currentTarget();
      if (!target) return respond(unavailable, 404);
      if (arAccess) return view.expiresAt > Date.now() && access.expiresAt > Date.now()
        ? respond({ status: "ready" }) : respond(unavailable, 404);
      if (arStatus) {
        const status = await memoryArTargetStatus(target, signal);
        return view.expiresAt > Date.now() && access.expiresAt > Date.now() ? respond({ status }) : respond(unavailable, 404);
      }
      const image = await readMemoryArImage(target, signal);
      if (!image || !await currentTarget() || view.expiresAt <= Date.now() || access.expiresAt <= Date.now()) return respond(unavailable, 404);
      return privateMemoryPhotoResponse(image);
    } catch {
      return respond({ error: "AR is temporarily unavailable." }, 502);
    }
  }

  if (signature) {
    const view = photoView.safeParse(openMemoryView(request.headers.get("X-Memory-Photo-View"), secret, photoViewScope)).data;
    if (!access || invitation || !view || view.expiresAt <= Date.now() ||
        view.accessSessionId !== access.accessSessionId || view.cardId !== access.cardId) return respond(unavailable, 404);
    const proof = view;
    async function currentSignature() {
      const response = await send(`/access/${proof.accessSessionId}`, undefined, proof.unlockToken);
      if (response.status !== 200) { void response.body?.cancel().catch(() => undefined); return; }
      const current = await contents(response, proof.cardId);
      return memoryLayout(current.template) ? memorySignatureAsset(current.template, current.signatureArtwork, proof.expiresAt) : undefined;
    }
    try {
      const asset = await currentSignature();
      if (!asset) return respond(unavailable, 404);
      const svg = await readMemorySignature(asset, signal);
      if (!svg || (await currentSignature())?.binding !== asset.binding ||
          asset.view.expiresAt <= Date.now() || access.expiresAt <= Date.now()) return respond(unavailable, 404);
      return privateMemorySignatureResponse(svg);
    } catch { return respond({ error: "Signature unavailable." }, 502); }
  }

  if (mediaId) {
    const view = photoView.safeParse(openMemoryView(readMediaViewCookie(request), secret, photoViewScope)).data;
    if (!access || invitation || !view || view.expiresAt <= Date.now() ||
      view.accessSessionId !== access.accessSessionId || view.cardId !== access.cardId) return respond(unavailable, 404);
    const selectedAccess = access;
    const unlockToken = view.unlockToken;
    async function selectedMedia() {
      const response = await send(`/access/${selectedAccess.accessSessionId}`, undefined, unlockToken);
      if (response.status !== 200) {
        void response.body?.cancel().catch(() => undefined);
        return;
      }
      const item = (await contents(response, selectedAccess.cardId)).items.find(({ id }) => id === mediaId);
      return item && sharedMemoryMedia(item, selectedAccess.cardId);
    }
    try {
      const media = await selectedMedia();
      if (!media || view.expiresAt <= Date.now() || access.expiresAt <= Date.now()) return respond(unavailable, 404);
      const stream = await openPrivateMemoryMedia(media, request.headers.get("Range"), AbortSignal.any([request.signal, AbortSignal.timeout(120_000)]));
      if (!stream) return respond({ error: "Playback is temporarily unavailable." }, 502);
      const current = await selectedMedia();
      if (current?.key !== media.key || view.expiresAt <= Date.now() || access.expiresAt <= Date.now()) {
        void stream.body?.cancel().catch(() => undefined);
        return respond(unavailable, 404);
      }
      return stream;
    } catch {
      return respond({ error: "Playback is temporarily unavailable." }, 502);
    }
  }

  if (photoId) {
    const view = photoView.safeParse(openMemoryView(request.headers.get("X-Memory-Photo-View"), secret, photoViewScope)).data;
    if (!access || invitation || !view || view.expiresAt <= Date.now() ||
      view.accessSessionId !== access.accessSessionId || view.cardId !== access.cardId) return respond(unavailable, 404);
    const accessPath = `/access/${access.accessSessionId}`;

    async function readPhoto(response: Response, cardId: string) {
      if (response.status !== 200) {
        void response.body?.cancel().catch(() => undefined);
        if ([400, 401, 403, 404, 410].includes(response.status)) return;
        throw new Error("Shared Memory unavailable");
      }
      const saved = (await contents(response, cardId)).items.find((item) => item.id === photoId);
      return saved && sharedMemoryPhoto(saved, cardId);
    }

    try {
      const photo = await readPhoto(await send(accessPath, undefined, view.unlockToken), access.cardId);
      if (!photo || view.expiresAt <= Date.now() || access.expiresAt <= Date.now()) return respond(unavailable, 404);
      const raster = await readPrivateMemoryPhoto(photo, signal);
      if (!raster) return respond({ error: "This photo is temporarily unavailable." }, 502);
      const current = await readPhoto(await send(accessPath, undefined, view.unlockToken), access.cardId);
      if (current?.key !== photo.key || view.expiresAt <= Date.now() || access.expiresAt <= Date.now()) return respond(unavailable, 404);
      return privateMemoryPhotoResponse(raster);
    } catch {
      return respond({ error: "This photo is temporarily unavailable." }, 502);
    }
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
    const visible = await contents(response, access.cardId);
    const photos = memoryPhotoItems(visible, access.cardId);
    const media = memoryMediaItems(visible, access.cardId);
    if (access.expiresAt <= Date.now()) return respond(unavailable);
    if (expiresAt <= Date.now()) return respond({ state: "locked" });
    const viewExpiresAt = Math.min(expiresAt, access.expiresAt);
    const viewToken = () => sealMemoryView({ cardId: access.cardId, accessSessionId: access.accessSessionId, expiresAt: viewExpiresAt, unlockToken }, secret, photoViewScope);
    const arExpiresAt = visible.arTarget && Math.min(visible.arTarget.expiresAt, viewExpiresAt);
    const arScan = visible.arTarget && arExpiresAt && arExpiresAt > Date.now() && {
      expiresAt: arExpiresAt, view: sealMemoryView({ cardId: access.cardId, accessSessionId: access.accessSessionId,
        expiresAt: arExpiresAt, unlockToken, key: visible.arTarget.key }, secret, arViewScope),
      model: unlockToken ? { state: "enabled", ringId: visible.arTarget.ringItemId } : { state: "pin-required" },
    };
    const projected = projectMemoryPresentation(visible, new Set(photos.map(({ id }) => id)));
    const signature = projected && memorySignatureAsset(visible.template, visible.signatureArtwork, viewExpiresAt)?.view;
    const presentation = respond({ state: "ready", notes: visible.view.notes, expiresAt: viewExpiresAt,
      ...(visible.template && { template: visible.template }), ...(arScan && { arScan }),
      ...(projected && { poster: projected.poster, posterTextIds: projected.textIds }),
      ...(signature && { signature: { ...signature, view: viewToken() } }),
      ...(photos.length > 0 && { photos: {
        items: photos, view: viewToken(),
      } }),
      ...(media.length > 0 && { media }),
    });
    if (media.length) presentation.headers.append("Set-Cookie", memoryMediaCookie(cookiePath, secure, viewToken(), viewExpiresAt));
    return presentation;
  }

  const previousView = access ? { state: "verified" } : unavailable;
  function finishInvitation() {
    return respond(previousView, 200, { invitation: null });
  }

  if (reading && !invitation) {
    if (!access || !notes) return respond(previousView);
    // Reuse the exact, unexpired recipient proof from the open scanner for an authorized Memory read.
    const view = currentArView();
    try { return await show(access, view?.unlockToken, view?.expiresAt); } catch { return respond({ error: offline }, 502); }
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
