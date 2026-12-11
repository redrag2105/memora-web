import { fetchFromGateway } from "../../../../../server/trusted-client-ip.ts";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { readOwnedMemoryCard } from "../../../../../lib/memory-cards.ts";
import { isEligibleForSavedNotes, memoryNoteEditInput, readEditableMemory, readMemoryContents, readMemoryNoteWrite } from "../../../../../lib/memory-notes.ts";
import { memoryPin } from "../../../../../lib/memory-pin-reset.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { memoryPhotoItems, privateMemoryPhotoResponse, readPrivateMemoryPhoto, sharedMemoryPhoto } from "../../../../../server/account/memory-photo-storage.ts";
import { openMemoryView, sealMemoryView } from "../../../../../server/account/memory-view-token.ts";
import { memoryMediaCookie, memoryMediaItems, openPrivateMemoryMedia, readMediaViewCookie, sharedMemoryMedia } from "../../../../../server/account/memory-media-storage.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";
import { readGuestOrdersBody } from "../../../../../server/guest/orders-http.ts";

const card = z.uuid().transform((value) => value.toLowerCase());
const cardQuery = z.strictObject({ card });
const photoQuery = cardQuery.extend({ photo: z.uuid() });
const mediaQuery = cardQuery.extend({ media: z.uuid() });
const unlockInput = z.strictObject({ cardId: card, pin: memoryPin });
const unlockReceipt = z.object({ statusCode: z.literal(200), data: z.object({
  unlockToken: z.string().regex(/^[a-f0-9]{64}$/), expiresInSeconds: z.int().positive().max(900),
}) });
const photoViewScope = "memora-memory-owner-photos:v1";
const photoView = z.object({
  cardId: card, sessionHash: z.string().regex(/^[a-f0-9]{64}$/), expiresAt: z.int().positive(),
  unlockToken: unlockReceipt.shape.data.shape.unlockToken.optional(),
});
const unavailable = "Saved notes are temporarily unavailable. Please try again.";
const missing = "This Memory card is unavailable.";
const ineligible = "Saved notes are unavailable for this card. Refresh the card to check its settings.";
const signIn = "Sign in to see your saved notes.";
const changed = "This card or its contents changed, or it is no longer eligible for this note editor. Refresh the saved notes.";
const uncertain = "We could not confirm that the note was saved. Refresh the saved notes to check before trying again.";

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function handle(request: Request, action: "read" | "photo" | "media" | "unlock" | "edit") {
  const config = getAccountConfig();
  if (!config) return respond({ error: missing }, 404);
  const { secret } = config;
  const url = new URL(request.url);
  if ((action === "unlock" || action === "edit") && (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return respond({ error: "This request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: signIn }, 401);

  const unlockInputData = action === "unlock" ? unlockInput.safeParse(await readGuestOrdersBody(request, 512)).data : undefined;
  const edit = action === "edit" ? memoryNoteEditInput.safeParse(await readGuestOrdersBody(request, 200_000)).data : undefined;
  const selection = action === "read" && url.searchParams.size === 1 ? cardQuery.safeParse(Object.fromEntries(url.searchParams)).data : undefined;
  const photoSelection = action === "photo" && url.searchParams.size === 2
    ? photoQuery.safeParse(Object.fromEntries(url.searchParams)).data : undefined;
  const mediaSelection = action === "media" && url.searchParams.size === 2
    ? mediaQuery.safeParse(Object.fromEntries(url.searchParams)).data : undefined;
  const requestedCard = unlockInputData?.cardId ?? edit?.cardId ?? selection?.card ?? photoSelection?.card ?? mediaSelection?.card;
  if (!requestedCard) return respond({ error: action === "unlock" ? "Enter a PIN of 4 to 6 digits."
    : action === "edit" ? "Review the saved notes and enter valid note text." : "Choose a valid Memory card." }, 400);
  const cardId = requestedCard;
  const path = `${config.baseUrl}/memory/cards/${cardId}`;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]);
  const authorization = `Bearer ${session.accessToken}`;
  const sessionHash = createHash("sha256").update(session.accessToken).digest("hex");
  async function send(suffix = "", params?: { pin: string } | { unlockToken: string } | { expectedRevision: string; items: object[] }) {
    signal.throwIfAborted();
    const write = params && !("unlockToken" in params);
    return fetchFromGateway(path + suffix, {
      headers: { Accept: "application/json", Authorization: authorization,
        ...(write && { "Content-Type": "application/json" }),
        ...(params && "unlockToken" in params && { "X-Memory-Unlock": params.unlockToken }),
      },
      ...(write && { method: "pin" in params ? "POST" : "PUT", body: JSON.stringify(params) }),
      credentials: "omit", cache: "no-store", redirect: "error", signal,
    });
  }

  async function verifyCard(hasPin = action === "unlock") {
    const response = await send();
    if (response.status === 401) return respond({ error: signIn }, 401);
    if ([403, 404].includes(response.status)) return respond({ error: missing }, 404);
    if (response.status !== 200) return respond({ error: unavailable }, 502);
    const card = readOwnedMemoryCard(await response.json(), cardId);
    if (!card) return respond({ error: missing }, 404);
    if (!isEligibleForSavedNotes(card) || card.hasPin !== hasPin) return respond({ error: ineligible }, 409);
    return null;
  }

  function loadEditSnapshot(revision: string, noteId?: string) {
    return {
      snapshot: createHmac("sha256", secret)
        .update(JSON.stringify(["memory-note-edit-v1", authorization, cardId, revision, noteId])).digest("hex"),
      noteId,
    };
  }

  let attemptedUnlock = false;
  let attemptedEdit = false;
  try {
    if (mediaSelection) {
      const failure = () => respond({ error: "This media is unavailable. Reopen the card to check its contents." }, 404);
      const view = photoView.safeParse(openMemoryView(readMediaViewCookie(request), secret, photoViewScope)).data;
      if (!view || view.cardId !== cardId || view.sessionHash !== sessionHash || view.expiresAt <= Date.now()) return failure();
      const unlockHeader = view.unlockToken ? { unlockToken: view.unlockToken } : undefined;
      async function selectedMedia() {
        const response = await send("/contents", unlockHeader);
        if (response.status !== 200) {
          void response.body?.cancel().catch(() => undefined);
          return;
        }
        const item = readMemoryContents(await response.json(), cardId).items.find(({ id }) => id === mediaSelection?.media);
        return item && sharedMemoryMedia(item, cardId);
      }
      const before = await verifyCard(Boolean(unlockHeader));
      if (before) return before;
      const media = await selectedMedia();
      if (!media || view.expiresAt <= Date.now()) return failure();
      const stream = await openPrivateMemoryMedia(media, request.headers.get("Range"), AbortSignal.any([request.signal, AbortSignal.timeout(120_000)]));
      if (!stream) return respond({ error: "Playback is temporarily unavailable." }, 502);
      const current = await selectedMedia();
      const after = await verifyCard(Boolean(unlockHeader));
      if (after || current?.key !== media.key || view.expiresAt <= Date.now()) {
        void stream.body?.cancel().catch(() => undefined);
        return after ?? failure();
      }
      return stream;
    }
    if (photoSelection) {
      const { photo: photoId } = photoSelection;
      const failure = () => respond({ error: "This photo is unavailable. Reopen the card to check its contents." }, 404);
      const view = photoView.safeParse(openMemoryView(request.headers.get("X-Memory-Photo-View"), secret, photoViewScope)).data;
      if (!view || view.cardId !== cardId || view.sessionHash !== sessionHash || view.expiresAt <= Date.now()) return failure();
      const unlockHeader = view.unlockToken ? { unlockToken: view.unlockToken } : undefined;
      const before = await verifyCard(Boolean(unlockHeader));
      if (before) return before;

      async function selectedPhoto() {
        const response = await send("/contents", unlockHeader);
        if (response.status !== 200) {
          void response.body?.cancel().catch(() => undefined);
          if ([400, 401, 403, 404, 409, 423].includes(response.status)) return;
          throw new Error("Could not read Memory contents");
        }
        const contents = readMemoryContents(await response.json(), cardId);
        const item = contents.items.find(({ id }) => id === photoId);
        return item && sharedMemoryPhoto(item, cardId);
      }

      const photo = await selectedPhoto();
      if (!photo || view.expiresAt <= Date.now()) return failure();
      const raster = await readPrivateMemoryPhoto(photo, signal);
      if (!raster) return respond({ error: "This photo is temporarily unavailable." }, 502);
      const current = await selectedPhoto();
      const after = await verifyCard(Boolean(unlockHeader));
      if (after) return after;
      if (current?.key !== photo.key || view.expiresAt <= Date.now()) return failure();
      return privateMemoryPhotoResponse(raster);
    }
    const before = await verifyCard();
    if (before) return before;
    let unlock: z.output<typeof unlockReceipt>["data"] | undefined;
    let expiresAt: number | undefined;
    if (unlockInputData) {
      if (session.accessExpiresAt <= Date.now()) return respond({ error: signIn }, 401);
      const startedAt = Date.now();
      attemptedUnlock = true;
      const response = await send("/contents/unlock", { pin: unlockInputData.pin });
      if (response.status === 401) return respond({ error: signIn }, 401);
      if (response.status === 400) return respond({ error: "The PIN was rejected. Check your PIN before trying again." }, 422);
      if ([403, 404, 409, 423].includes(response.status)) return respond({ error: ineligible }, 409);
      if (response.status === 429) return respond({ error: "Wait before trying another PIN." }, 429);
      if (response.status !== 200) return respond({ error: "The PIN check could not be confirmed. Try again manually." }, 502);
      unlock = unlockReceipt.parse(await response.json()).data;
      expiresAt = Math.min(startedAt + unlock.expiresInSeconds * 1000, session.accessExpiresAt);
      if (expiresAt <= Date.now()) return respond({ error: ineligible }, 409);
    }
    const response = await send("/contents", unlock && { unlockToken: unlock.unlockToken });
    if (response.status === 401) return respond({ error: signIn }, 401);
    if ([400, 403, 404, 409].includes(response.status)) return respond({ error: ineligible }, 409);
    if (response.status !== 200) return respond({ error: unavailable }, 502);
    const contents = readMemoryContents(await response.json(), cardId);
    const after = await verifyCard();
    if (after) return after;
    if (expiresAt !== undefined && expiresAt <= Date.now()) return respond({ error: ineligible }, 409);
    const present = (current: typeof contents) => {
      const available = action !== "unlock" && readEditableMemory(current);
      const items = memoryPhotoItems(current, cardId);
      const media = memoryMediaItems(current, cardId);
      const galleryExpiresAt = expiresAt ?? Math.min(Date.now() + 900_000, session.accessExpiresAt);
      const canViewMedia = media.length > 0 && galleryExpiresAt > Date.now();
      const viewToken = () => sealMemoryView({ cardId, sessionHash, expiresAt: galleryExpiresAt, unlockToken: unlock?.unlockToken }, secret, photoViewScope);
      const photos = items.length && galleryExpiresAt > Date.now() ? {
        items, view: viewToken(),
      } : undefined;
      const presentation = respond({
        ...current.view, ...(expiresAt !== undefined && { expiresAt }),
        ...(photos && { photos, expiresAt: galleryExpiresAt }),
        ...(canViewMedia && { media, expiresAt: galleryExpiresAt }),
        ...(available && { edit: loadEditSnapshot(available.revision, available.note?.id) }),
      });
      if (canViewMedia) presentation.headers.append("Set-Cookie", memoryMediaCookie(url.pathname,
        (config.origin ?? url.origin).startsWith("https:"), viewToken(), galleryExpiresAt));
      return presentation;
    };
    if (!edit) return present(contents);

    const available = readEditableMemory(contents);
    if (!available || available.note?.id !== edit.noteId) return respond({ error: changed }, 409);
    const { revision, note: prior, noteSortOrder, retained } = available;
    const proof = loadEditSnapshot(revision, edit.noteId);
    if (!timingSafeEqual(Buffer.from(proof.snapshot, "hex"), Buffer.from(edit.snapshot, "hex"))) return respond({ error: changed }, 409);
    if (prior?.text === edit.text && prior.title === edit.title) return present(contents);
    if (session.accessExpiresAt <= Date.now()) return respond({ error: signIn }, 401);

    attemptedEdit = true;
    const saved = await send("/contents", { expectedRevision: revision, items: [
      ...retained,
      { contentType: "TEXT", status: "ACTIVE", title: edit.title, textContent: edit.text, sortOrder: noteSortOrder },
    ].sort((left, right) => left.sortOrder - right.sortOrder) });
    if (saved.status === 401) return respond({ error: signIn }, 401);
    if ([403, 404].includes(saved.status)) return respond({ error: missing }, 404);
    if ([400, 409, 422].includes(saved.status)) return respond({ error: changed }, 409);
    if (saved.status === 429) return respond({ error: "Wait before saving the note again." }, 429);
    if (saved.status !== 200) return respond({ code: "uncertain", error: uncertain }, 502);
    const receipt = readMemoryNoteWrite(await saved.json(), cardId);
    const matchesPreservedContents = (current: ReturnType<typeof readEditableMemory>) => current?.note &&
      current.note.text === edit.text && current.note.title === edit.title && current.noteSortOrder === noteSortOrder &&
      JSON.stringify(current.retained) === JSON.stringify(retained);
    const result = readEditableMemory(receipt);
    if (!result?.note || result.revision === revision || !matchesPreservedContents(result)) {
      return respond({ code: "uncertain", error: uncertain }, 502);
    }

    const readback = await send("/contents");
    if (readback.status !== 200 || await verifyCard()) return respond({ code: "uncertain", error: uncertain }, 502);
    const confirmed = readMemoryContents(await readback.json(), cardId);
    const persisted = readEditableMemory(confirmed);
    if (confirmed.revision !== receipt.revision || persisted?.note?.id !== result.note.id ||
        !matchesPreservedContents(persisted) || confirmed.items.some(({ id }) => !receipt.items.some((item) => item.id === id))) {
      return respond({ code: "uncertain", error: uncertain }, 502);
    }
    return present(confirmed);
  } catch {
    if (attemptedEdit) return respond({ code: "uncertain", error: uncertain }, 502);
    return respond({ error: action === "photo" ? "This photo is temporarily unavailable." : action === "media" ? "Playback is temporarily unavailable."
      : attemptedUnlock ? "The notes could not be unlocked. Try again manually." : unavailable }, 502);
  }
}

export function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  return handle(request, query.has("media") ? "media" : query.has("photo") ? "photo" : "read");
}

export function POST(request: Request) {
  return handle(request, "unlock");
}

export function PUT(request: Request) {
  return handle(request, "edit");
}
