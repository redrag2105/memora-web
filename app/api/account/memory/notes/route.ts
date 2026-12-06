import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { readOwnedMemoryCard } from "../../../../../lib/memory-cards.ts";
import { isEligibleForSavedNotes, memoryNoteEditInput, readMemoryContents, readMemoryNoteWrite, readSinglePlainNote } from "../../../../../lib/memory-notes.ts";
import { memoryPin } from "../../../../../lib/memory-pin-reset.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";
import { readGuestOrdersBody } from "../../../../../server/guest/orders-http.ts";

const card = z.uuid().transform((value) => value.toLowerCase());
const cardQuery = z.strictObject({ card });
const unlockInput = z.strictObject({ cardId: card, pin: memoryPin });
const unlockReceipt = z.object({ statusCode: z.literal(200), data: z.object({
  unlockToken: z.string().regex(/^[a-f0-9]{64}$/), expiresInSeconds: z.int().positive().max(900),
}) });
const unavailable = "Saved notes are temporarily unavailable. Please try again.";
const missing = "This Memory card is unavailable.";
const ineligible = "Saved notes are unavailable for this card. Refresh the card to check its settings.";
const signIn = "Sign in to see your saved notes.";
const changed = "This card or its contents changed, or it is no longer eligible for this note editor. Refresh the saved notes.";
const uncertain = "We could not confirm that the note was saved. Refresh the saved notes to check before trying again.";

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function handle(request: Request, action: "read" | "unlock" | "edit") {
  const config = getAccountConfig();
  if (!config) return respond({ error: missing }, 404);
  const { secret } = config;
  const url = new URL(request.url);
  if (action !== "read" && (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return respond({ error: "This request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: signIn }, 401);

  const unlockInputData = action === "unlock" ? unlockInput.safeParse(await readGuestOrdersBody(request, 512)).data : undefined;
  const edit = action === "edit" ? memoryNoteEditInput.safeParse(await readGuestOrdersBody(request, 200_000)).data : undefined;
  const selection = action === "read" && url.searchParams.size === 1 ? cardQuery.safeParse(Object.fromEntries(url.searchParams)).data : undefined;
  const requestedCard = unlockInputData?.cardId ?? edit?.cardId ?? selection?.card;
  if (!requestedCard) return respond({ error: action === "unlock" ? "Enter a PIN of 4 to 6 digits."
    : action === "edit" ? "Review the saved notes and enter valid note text." : "Choose a valid Memory card." }, 400);
  const cardId = requestedCard;
  const path = `${config.baseUrl}/memory/cards/${cardId}`;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]);
  const authorization = `Bearer ${session.accessToken}`;
  async function send(suffix = "", params?: { pin: string } | { unlockToken: string } | { expectedRevision: string; items: object[] }) {
    signal.throwIfAborted();
    const write = params && !("unlockToken" in params);
    return fetch(path + suffix, {
      headers: { Accept: "application/json", Authorization: authorization,
        ...(write && { "Content-Type": "application/json" }),
        ...(params && "unlockToken" in params && { "X-Memory-Unlock": params.unlockToken }),
      },
      ...(write && { method: "pin" in params ? "POST" : "PUT", body: JSON.stringify(params) }),
      credentials: "omit", cache: "no-store", redirect: "error", signal,
    });
  }

  async function verifyCard() {
    const response = await send();
    if (response.status === 401) return respond({ error: signIn }, 401);
    if ([403, 404].includes(response.status)) return respond({ error: missing }, 404);
    if (response.status !== 200) return respond({ error: unavailable }, 502);
    const card = readOwnedMemoryCard(await response.json(), cardId);
    if (!card) return respond({ error: missing }, 404);
    if (!isEligibleForSavedNotes(card) || card.hasPin !== (action === "unlock")) return respond({ error: ineligible }, 409);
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
    const { revision, view } = contents;
    if (!edit) return respond({
      ...view, ...(expiresAt !== undefined && { expiresAt }),
      ...(action === "read" && revision && !contents.items.length && { edit: loadEditSnapshot(revision) }),
    });

    const plain = readSinglePlainNote(contents);
    if (!revision || (contents.items.length ? !plain || plain.id !== edit.noteId : edit.noteId !== undefined)) {
      return respond({ error: changed }, 409);
    }
    const proof = loadEditSnapshot(revision, edit.noteId);
    if (!timingSafeEqual(Buffer.from(proof.snapshot, "hex"), Buffer.from(edit.snapshot, "hex"))) return respond({ error: changed }, 409);
    if (plain?.text === edit.text && plain.title === edit.title) return respond({ ...view, edit: proof });
    if (session.accessExpiresAt <= Date.now()) return respond({ error: signIn }, 401);

    attemptedEdit = true;
    const saved = await send("/contents", { expectedRevision: revision, items: [
      { contentType: "TEXT", title: edit.title, textContent: edit.text, sortOrder: 0 },
    ] });
    if (saved.status === 401) return respond({ error: signIn }, 401);
    if ([403, 404].includes(saved.status)) return respond({ error: missing }, 404);
    if ([400, 409, 422].includes(saved.status)) return respond({ error: changed }, 409);
    if (saved.status === 429) return respond({ error: "Wait before saving the note again." }, 429);
    if (saved.status !== 200) return respond({ code: "uncertain", error: uncertain }, 502);
    const receipt = readMemoryNoteWrite(await saved.json(), cardId);
    const note = readSinglePlainNote(receipt);
    if (!receipt.revision || receipt.revision === revision || !note || note.text !== edit.text || note.title !== edit.title) {
      return respond({ code: "uncertain", error: uncertain }, 502);
    }

    const readback = await send("/contents");
    if (readback.status !== 200 || await verifyCard()) return respond({ code: "uncertain", error: uncertain }, 502);
    const confirmed = readMemoryContents(await readback.json(), cardId);
    const persisted = readSinglePlainNote(confirmed);
    if (confirmed.revision !== receipt.revision || persisted?.id !== note.id || persisted.text !== note.text || persisted.title !== note.title) {
      return respond({ code: "uncertain", error: uncertain }, 502);
    }
    // Commerce replaces all rows. An existing note is editable only when this
    // response proves it was created as the sole plain note in this view.
    return respond({ ...confirmed.view, edit: loadEditSnapshot(receipt.revision, persisted.id) });
  } catch {
    if (attemptedEdit) return respond({ code: "uncertain", error: uncertain }, 502);
    return respond({ error: attemptedUnlock ? "The notes could not be unlocked. Try again manually." : unavailable }, 502);
  }
}

export function GET(request: Request) {
  return handle(request, "read");
}

export function POST(request: Request) {
  return handle(request, "unlock");
}

export function PUT(request: Request) {
  return handle(request, "edit");
}
