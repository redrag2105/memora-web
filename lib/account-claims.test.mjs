import assert from "node:assert/strict";
import test from "node:test";
import * as route from "../app/api/account/claims/route.ts";
import { ACCOUNT_SESSION_COOKIE, encodeAccountSession } from "../server/account/session.ts";

const base = "http://127.0.0.1:4010/api/v1";
const secret = "f4".repeat(32);
const claimId = "e9f60d3d-ee79-422a-9d89-9c4a5a0c9442";
const otherId = "8a7421ce-53e8-4e95-a54b-ff740188e636";
const orderId = "e0eab76b-ccdd-4e91-bfa4-531535ddc590";
const ringItemId = "3a102aad-0548-45d1-a294-41b7a9819d22";
const quoteId = "c6826483-d1bb-4815-b7e1-e8eec840b0a9";
const requestId = "14779ba9-577f-4e24-be74-1f1fb5374726";
const at = "2026-12-02T15:25:00.000Z";
const submittedAt = "2026-12-03T10:20:00+07:00";
const summary = { claimId, claimNo: "CLM-FIXTURE", claimType: "MAINTENANCE", status: "SUBMITTED", submittedAt };
const claim = { ...summary, orderId, ringItemId };
const detail = {
  summary: claim, handedOverAt: at, timeline: [{ status: "SUBMITTED", occurredAt: submittedAt, actorId: otherId }],
  description: "do-not-return", issueCategory: "do-not-return", requestedResolution: "do-not-return",
  evidence: [{ evidenceId: otherId, evidenceNote: "Previous note", createdAt: at, actor: "do-not-return" }],
};
const quote = {
  id: quoteId, quoteNo: "QUO-CLM-FIXTURE", quoteType: "SERVICE", versionNo: 1, status: "ISSUED",
  totalAmount: 530000, currency: "VND", createdAt: at, issuedAt: at,
  items: [{ description: "do-not-return", ringItemId }], acceptedByCustomerIdentityId: otherId,
  createdByUserId: otherId,
};
const listPath = "/claims?page=2&limit=12";
const selection = `page=2&claim=${claimId}`;
const detailPath = `/claims/${claimId}`;
const quotePath = `${detailPath}/quotes`;
const eligibilityPath = `${detailPath}/maintenance-eligibility`;
const serviceCoveragePath = `${eligibilityPath}?serviceCode=STANDARD_POLISHING`;
const handbackPath = `${detailPath}/handback-session`;
const evidencePath = `${detailPath}/evidence`;
const photoUploadPath = `${evidencePath}/uploads`;
const acceptancePath = `${quotePath}/${quoteId}/accept`;
const cancelPath = `${detailPath}/cancel`;
const meta = { page: 2, limit: 12, total: 13, totalPages: 2 };
const note = "Please check the small scratch by the setting.";
const payableQuote = {
  ...quote, subtotalAmount: 520000, deliveryAmount: 30000, adjustmentAmount: -20000,
  items: [{ id: requestId, ringItemId, description: "Standard polishing", quantity: 1,
    unitAmount: 520000, lineAmount: 520000, priceSourceType: "do-not-return" }],
};

function envelope(data, pagination) {
  return Response.json({ statusCode: 200, message: "SUCCESS", data, ...(pagination && { meta: pagination }) });
}

function setup(t) {
  const settings = { MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_SESSION_SECRET: secret };
  const previous = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const expiry = Date.now() + 300000;
  const cookie = `${ACCOUNT_SESSION_COOKIE}=${encodeAccountSession({
    accessToken: "account-fixture", accessExpiresAt: expiry, expiresAt: expiry,
    cookies: [{ name: "upstream_refresh", value: "fixture-refresh", path: "/api/v1/auth", httpOnly: true }],
  }, Buffer.from(secret, "hex"))}`;
  const calls = [];
  const override = new Map();
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (new URL(url).origin === "https://storage.memora.style") {
      calls.push("storage PUT");
      assert.equal(init.method, "PUT");
      assert.equal(init.credentials, "omit");
      assert.equal(init.redirect, "error");
      assert.deepEqual(Object.fromEntries(new Headers(init.headers)), { "content-type": "image/png" });
      assert.deepEqual(Buffer.from(init.body), photo);
      return new Response(null, { status: 200 });
    }
    assert.ok(url.startsWith(base));
    const path = url.slice(base.length);
    calls.push(path);
    const headers = new Headers(init.headers);
    assert.equal(init.method ?? "GET", [photoUploadPath, evidencePath, acceptancePath, cancelPath].includes(path) ? "POST" : "GET");
    assert.equal(headers.get("Authorization"), "Bearer account-fixture");
    assert.equal(headers.get("Cookie"), null);
    assert.equal(headers.get("x-guest-session-id"), null);
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    assert.equal(init.credentials, "omit");
    if (override.has(path)) return override.get(path)(init);
    if (path === listPath) return envelope([claim], meta);
    if (path === detailPath) return envelope(detail);
    if (path === quotePath) return envelope({ quotes: [quote, { status: "DRAFT", quoteNo: "do-not-return" }] });
    assert.fail(`Unexpected upstream request ${path}`);
  });
  return { override, calls, read(query, accountCookie = cookie, signal, headers = {}) {
    return route.GET(new Request(`https://web.example/api/account/claims?${query}`, {
      signal, headers: { Cookie: `${accountCookie}; guest=not-an-account`, Authorization: "Bearer injected", "x-guest-session-id": "injected", ...headers },
    }));
  }, submit(body, { accountCookie = cookie, origin = "https://web.example", type = "application/json" } = {}) {
    return route.POST(new Request("https://web.example/api/account/claims", {
      method: "POST", headers: { Origin: origin, Cookie: accountCookie, "Content-Type": type }, body: JSON.stringify(body),
    }));
  }, upload({ query = `${selection}&photo=upload`, from = "https://web.example", body = photo } = {}) {
    return route.POST(new Request(`https://web.example/api/account/claims?${query}`, {
      method: "POST", headers: { Origin: from, Cookie: cookie, "Content-Type": "image/png" }, body,
    }));
  } };
}

const photo = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aag0AAAAASUVORK5CYII=", "base64");

test("claim photo upload verifies exact ownership before proxying only a same-claim signed storage URL", async (t) => {
  const { upload, override, calls } = setup(t);
  let signerHost = "https://outside.example";
  let signerClaim = claimId;
  override.set(photoUploadPath, (init) => {
    const { requestId: uploadId, contentType, byteSize } = JSON.parse(init.body);
    assert.match(uploadId, /^[a-f0-9-]{36}$/);
    assert.equal(contentType, "image/png");
    assert.equal(byteSize, photo.byteLength);
    return Response.json({ statusCode: 201, data: { uploadId, uploadHeaders: { "Content-Type": contentType },
      uploadUrl: `${signerHost}/memora-personalization/after-sales/claims/${signerClaim}/evidence/${uploadId}?X-Amz-Signature=private`,
      expiresAt: new Date(Date.now() + 60_000).toISOString() } }, { status: 201 });
  });
  assert.equal((await upload({ from: "https://evil.example" })).status, 403);
  assert.equal((await upload({ body: Buffer.from("not a photo") })).status, 400);
  assert.equal((await upload({ query: `page=2&claim=${otherId}&photo=upload` })).status, 404);
  assert.deepEqual(calls.splice(0), [listPath]);
  assert.equal((await upload()).status, 502);
  assert.deepEqual(calls.splice(0), [listPath, detailPath, photoUploadPath]);

  signerHost = "https://storage.memora.style";
  signerClaim = otherId;
  assert.equal((await upload()).status, 502);
  assert.deepEqual(calls.splice(0), [listPath, detailPath, photoUploadPath]);

  signerClaim = claimId;
  const response = await upload();
  assert.equal(response.status, 201);
  const { ticket } = await response.json();
  assert.equal(typeof ticket, "string");
  assert.doesNotMatch(ticket, /storage\.memora\.style|Signature|evidence/);
  assert.deepEqual(calls, [listPath, detailPath, photoUploadPath, "storage PUT"]);
});

test("photo-only and combined evidence are confirmed through exact owned readback and retry without another write", async (t) => {
  const { read, submit, upload, override, calls } = setup(t);
  const openClaim = { ...claim, status: "NEED_MORE_INFO" };
  override.set(detailPath, () => envelope({ ...detail, summary: openClaim }));
  let photoId;
  override.set(photoUploadPath, (init) => {
    const { requestId: uploadId, contentType } = JSON.parse(init.body);
    photoId = uploadId;
    return Response.json({ statusCode: 201, data: { uploadId, uploadHeaders: { "Content-Type": contentType },
      uploadUrl: `https://storage.memora.style/memora-personalization/after-sales/claims/${claimId}/evidence/${uploadId}?X-Amz-Signature=private`,
      expiresAt: new Date(Date.now() + 60_000).toISOString() } }, { status: 201 });
  });
  const { ticket } = await (await upload()).json();
  calls.length = 0;
  const command = { action: "attachPhotos", claimId, page: 2, requestId, tickets: [ticket] };
  assert.equal((await submit({ ...command, tickets: [ticket.replace(/[0-9a-f]$/, (character) => character === "a" ? "b" : "a")] })).status, 409);
  assert.deepEqual(calls.splice(0), [listPath, detailPath]);
  const saved = { evidenceId: requestId, createdAt: at, photos: [{ uploadId: photoId, url: "https://storage.example/secret" }] };
  override.set(evidencePath, () => new Response(null, { status: 409 }));
  assert.equal((await submit(command)).status, 409);
  assert.deepEqual(calls.splice(0), [listPath, detailPath, evidencePath, detailPath]);
  override.set(evidencePath, (init) => {
    assert.deepEqual(JSON.parse(init.body), { requestId, uploadIds: [photoId] });
    override.set(detailPath, () => envelope({ ...detail, summary: openClaim, evidence: [saved] }));
    throw new Error("Lost evidence response");
  });
  const response = await submit(command);
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { evidenceId: requestId, createdAt: at });
  assert.deepEqual(calls.splice(0), [listPath, detailPath, evidencePath, detailPath]);
  assert.equal((await submit(command)).status, 201);
  assert.equal((await submit({ ...command, evidenceNote: "changed" })).status, 409);
  assert.deepEqual(calls.splice(0), [listPath, detailPath, listPath, detailPath]);
  override.set(detailPath, () => envelope({ ...detail, summary: openClaim, evidence: [{ ...saved, evidenceNote: note }] }));
  const result = await (await read(selection)).json();
  assert.deepEqual(result.detail.evidence, [{ evidenceId: requestId, createdAt: at, evidenceNote: note }]);
  assert.deepEqual(result.detail.photoEvidence, [{ evidenceId: requestId, createdAt: at, count: 1 }]);
  assert.doesNotMatch(JSON.stringify(result), new RegExp(`storage\\.example|${photoId}`));
});

test("claim list has exact paging, projects safe fields and never loads another Account product", async (t) => {
  const { read, calls, override } = setup(t);
  const response = await read("page=2");
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await response.json(), { claims: [summary], page: 2, totalPages: 2 });
  assert.deepEqual(calls.splice(0), [listPath]);
  override.set(listPath, () => envelope([claim], { ...meta, page: 1 }));
  assert.equal((await read("page=2")).status, 502);
});

const handbackDemand = { "X-Claim-Handback": "show" };
const handbackQuery = `${selection}&handback=qr`;
const returnReady = { ...claim, status: "READY_FOR_RETURN" };

test("service handback QR is requested only on demand for the exact owned ready claim", async (t) => {
  const { read, calls, override } = setup(t);
  const expiresAt = new Date(Date.now() + 60_000).toISOString();
  const qrToken = "A".repeat(43);
  override.set(listPath, () => envelope([returnReady], meta));
  override.set(detailPath, () => envelope({ ...detail, summary: returnReady }));
  override.set(handbackPath, () => envelope({ claimId, status: "CREATED", sessionId: otherId, expiresAt, qrToken,
    recipientName: "private recipient", handoverType: "AFTER_SALES_RETURN" }));
  assert.equal((await read(selection)).status, 200);
  assert.deepEqual(calls.splice(0), [listPath, detailPath, quotePath]);
  assert.equal((await read(handbackQuery)).status, 400);
  assert.equal((await read(handbackQuery, "guest=fixture", undefined, handbackDemand)).status, 401);
  assert.equal((await read(`${handbackQuery}&eligibility=summary`, undefined, undefined, handbackDemand)).status, 400);
  assert.deepEqual(calls, []);

  const response = await read(handbackQuery, undefined, undefined, handbackDemand);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await response.json(), { claimId, state: "ready", expiresAt, qrToken });
  assert.deepEqual(calls.splice(0), [listPath, detailPath, handbackPath]);

  override.set(detailPath, () => envelope({ ...detail, summary: { ...returnReady, ringItemId: otherId } }));
  assert.equal((await read(handbackQuery, undefined, undefined, handbackDemand)).status, 404);
  assert.deepEqual(calls.splice(0), [listPath, detailPath]);
  override.set(detailPath, () => envelope(detail));
  assert.deepEqual(await (await read(handbackQuery, undefined, undefined, handbackDemand)).json(), { claimId, state: "unavailable" });
  assert.deepEqual(calls, [listPath, detailPath]);
});

test("service handback verifies response identity and keeps expired or consumed tokens out of the browser", async (t) => {
  const { read, calls, override } = setup(t);
  const now = Date.now();
  const expiresAt = new Date(now + 60_000).toISOString();
  const earlier = new Date(now - 10_000).toISOString();
  const qrToken = "B".repeat(43);
  override.set(listPath, () => envelope([returnReady], meta));
  override.set(detailPath, () => envelope({ ...detail, summary: returnReady }));
  const reveal = () => read(handbackQuery, undefined, undefined, handbackDemand);

  override.set(handbackPath, () => envelope({ claimId: otherId, status: "CREATED", sessionId: requestId, expiresAt, qrToken }));
  const mismatch = await reveal();
  assert.equal(mismatch.status, 502);
  assert.doesNotMatch(await mismatch.text(), new RegExp(qrToken));
  override.set(handbackPath, () => envelope({ claimId, status: "CREATED", sessionId: requestId, expiresAt: earlier, qrToken }));
  assert.deepEqual(await (await reveal()).json(), { claimId, state: "unavailable" });

  override.set(handbackPath, () => envelope({ claimId, status: "VERIFIED", sessionId: requestId,
    expiresAt: earlier, verifiedAt: earlier, verificationExpiresAt: expiresAt, qrToken }));
  assert.deepEqual(await (await reveal()).json(), { claimId, state: "verified", verifiedAt: earlier, expiresAt });

  override.set(handbackPath, () => new Response(null, { status: 404 }));
  assert.deepEqual(await (await reveal()).json(), { claimId, state: "unavailable" });
  assert.ok(calls.every((path) => [listPath, detailPath, handbackPath].includes(path)));
});

const cancelledAt = "2026-12-03T10:45:00+07:00";
const cancelledReceipt = { claimId, status: "CANCELLED", cancelledAt };
const cancelledDetail = {
  ...detail, summary: { ...claim, status: "CANCELLED" },
  timeline: [...detail.timeline, { status: "CANCELLED", occurredAt: cancelledAt }],
};
const submittedPath = `${listPath}&status=SUBMITTED`;
const triagePath = `${listPath}&status=TRIAGE_PENDING`;

async function prepareCancellation({ read, calls }, listStatus = "SUBMITTED") {
  const selected = await read(`${selection}&status=${listStatus}`);
  assert.equal(selected.status, 200);
  const { cancellation } = await selected.json();
  assert.match(cancellation?.snapshot ?? "", /^[a-f0-9]{64}$/);
  assert.deepEqual(calls.splice(0), [`${listPath}&status=${listStatus}`, detailPath, quotePath]);
  return { action: "cancelClaim", claimId, page: 2, listStatus, requestId, confirmed: true, ...cancellation };
}

test("account claim cancellation requires confirmation, exact selection, and a fresh owned detail", async (t) => {
  const fixture = setup(t);
  const { submit, override, calls } = fixture;
  override.set(submittedPath, () => envelope([claim], meta));
  const input = await prepareCancellation(fixture);
  assert.equal((await submit(input, { accountCookie: "guest=fixture" })).status, 401);
  assert.equal((await submit(input, { origin: "https://other.example" })).status, 403);
  assert.equal((await submit({ ...input, confirmed: false })).status, 400);
  assert.deepEqual(calls, []);

  override.set(detailPath, () => envelope({ ...detail, summary: { ...claim, ringItemId: otherId } }));
  assert.equal((await submit(input)).status, 404);
  assert.deepEqual(calls.splice(0), [submittedPath, detailPath]);
  override.set(detailPath, () => envelope({ ...detail, summary: { ...claim, status: "INSPECTION_REQUIRED" } }));
  assert.equal((await submit(input)).status, 409);
  assert.deepEqual(calls.splice(0), [submittedPath, detailPath]);

  override.set(detailPath, () => envelope(detail));
  assert.equal((await submit({ ...input, snapshot: "f".repeat(64) })).status, 404);
  assert.deepEqual(calls.splice(0), [submittedPath, detailPath]);
});

test("exact cancellation receipts confirm the selected claim and a retry survives a status-filter change", async (t) => {
  const fixture = setup(t);
  const { read, submit, override, calls } = fixture;
  const triage = { ...claim, status: "TRIAGE_PENDING" };
  override.set(triagePath, () => envelope([triage], meta));
  override.set(detailPath, () => envelope({ ...detail, summary: triage }));
  const input = await prepareCancellation(fixture, "TRIAGE_PENDING");
  override.set(cancelPath, (request) => {
    assert.deepEqual(JSON.parse(request.body), { requestId });
    override.set(triagePath, () => envelope([], { ...meta, total: 0, totalPages: 0 }));
    override.set(detailPath, () => envelope(cancelledDetail));
    return envelope({ ...cancelledReceipt, cancellationReason: "do-not-return" });
  });
  const response = await submit(input);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await response.json(), cancelledReceipt);
  assert.deepEqual(calls.splice(0), [triagePath, detailPath, cancelPath]);

  const replay = await submit(input);
  assert.equal(replay.status, 200);
  assert.deepEqual(await replay.json(), cancelledReceipt);
  assert.deepEqual(calls.splice(0), [triagePath, detailPath]);
  const filtered = await read("page=2&status=TRIAGE_PENDING");
  assert.deepEqual(await filtered.json(), { page: 2, totalPages: 0, claims: [] });
});

test("claim cancellation reports custody conflict and confirms ambiguous writes only by an exact readback", async (t) => {
  const fixture = setup(t);
  const { submit, override, calls } = fixture;
  override.set(submittedPath, () => envelope([claim], meta));
  const input = await prepareCancellation(fixture);
  override.set(cancelPath, () => new Response(null, { status: 409 }));
  assert.equal((await submit(input)).status, 409);
  assert.deepEqual(calls.splice(0), [submittedPath, detailPath, cancelPath]);

  override.set(cancelPath, (request) => {
    assert.deepEqual(JSON.parse(request.body), { requestId });
    return envelope({ ...cancelledReceipt, claimId: otherId });
  });
  assert.equal((await submit(input)).status, 502);
  assert.deepEqual(calls.splice(0), [submittedPath, detailPath, cancelPath, detailPath]);

  override.set(cancelPath, (request) => {
    assert.deepEqual(JSON.parse(request.body), { requestId });
    override.set(detailPath, () => envelope(cancelledDetail));
    throw new TypeError("fixture lost the response");
  });
  const response = await submit(input);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), cancelledReceipt);
  assert.deepEqual(calls.splice(0), [submittedPath, detailPath, cancelPath, detailPath]);
});

test("a claim awaiting information shows the request, protects photo links and remains cancellable before custody", async (t) => {
  const { read, override, submit } = setup(t);
  const status = "NEED_MORE_INFO";
  const awaitingInformation = { ...claim, status };
  override.set(`${listPath}&status=${status}`, () => envelope([awaitingInformation], meta));
  override.set(detailPath, () => envelope({
    ...detail,
    summary: awaitingInformation,
    requiredInfo: "Share a photo of the setting.",
    timeline: [...detail.timeline, { status, occurredAt: cancelledAt }],
    evidence: [...detail.evidence, {
      evidenceId: requestId, createdAt: at,
      photos: [{ uploadId: otherId, contentType: "image/png", url: "https://fixture.example/private", expiresAt: cancelledAt }],
    }],
  }));
  const selected = await read(`${selection}&status=${status}`);
  assert.equal(selected.status, 200);
  const payload = await selected.json();
  assert.equal(payload.detail.summary.status, status);
  assert.equal(payload.detail.requiredInfo, "Share a photo of the setting.");
  assert.equal(payload.detail.timeline.at(-1).status, status);
  assert.deepEqual(payload.detail.evidence, [{ evidenceId: otherId, evidenceNote: "Previous note", createdAt: at }]);
  const snapshot = payload.cancellation?.snapshot;
  assert.match(snapshot ?? "", /^[a-f0-9]{64}$/);
  const command = { action: "cancelClaim", claimId, page: 2, listStatus: status, requestId, confirmed: true, snapshot };
  override.set(cancelPath, () => new Response(null, { status: 409 }));
  assert.equal((await submit(command)).status, 409);
  override.set(cancelPath, (request) => {
    assert.deepEqual(JSON.parse(request.body), { requestId });
    return envelope(cancelledReceipt);
  });
  const cancelled = await submit(command);
  assert.equal(cancelled.status, 200);
  assert.deepEqual(await cancelled.json(), cancelledReceipt);
});

test("claim status filters bind the list, selected claim, and evidence write to the same page", async (t) => {
  const { read, submit, calls, override } = setup(t);
  const filter = "status=SUBMITTED";
  const filteredPath = `${listPath}&${filter}`;
  override.set(filteredPath, () => envelope([claim], meta));

  assert.equal((await read("page=2&status=UNKNOWN")).status, 400);
  assert.equal((await read(`page=2&${filter}&${filter}`)).status, 400);
  assert.deepEqual(calls, []);

  const list = await read(`page=2&${filter}`);
  assert.equal(list.status, 200);
  assert.deepEqual(await list.json(), { claims: [summary], page: 2, totalPages: 2 });
  assert.deepEqual(calls.splice(0), [filteredPath]);
  assert.equal((await read(`${selection}&${filter}`)).status, 200);
  assert.deepEqual(calls.splice(0), [filteredPath, detailPath, quotePath]);

  override.set(evidencePath, (request) => {
    assert.deepEqual(JSON.parse(request.body), { requestId, evidenceNote: note });
    return Response.json({ statusCode: 201, data: { evidenceId: requestId, createdAt: at } }, { status: 201 });
  });
  assert.equal((await submit({ claimId, page: 2, listStatus: "SUBMITTED", requestId, evidenceNote: note })).status, 201);
  assert.deepEqual(calls.splice(0), [filteredPath, detailPath, evidencePath]);

  override.set(filteredPath, () => envelope([{ ...claim, status: "CLOSED" }], meta));
  assert.equal((await read(`${selection}&${filter}`)).status, 502);
  assert.deepEqual(calls.splice(0), [filteredPath]);
  override.set(filteredPath, () => envelope([], { ...meta, total: 0, totalPages: 0 }));
  assert.equal((await read(`${selection}&${filter}`)).status, 404);
  assert.deepEqual(calls, [filteredPath]);
});

test("no account, duplicate or malformed query, or wrong page cannot trigger a claim detail", async (t) => {
  const { read, calls, override } = setup(t);
  assert.equal((await read(selection, "")).status, 401);
  for (const query of [`claim=${claimId}`, `${selection}&page=3`, "page=1&claim=../orders", "page=2&token=untrusted"]) {
    assert.equal((await read(query)).status, 400);
  }
  assert.deepEqual(calls, []);
  override.set(listPath, () => envelope([{ ...claim, claimId: otherId }], meta));
  const unknown = await read(selection);
  assert.equal(unknown.status, 404);
  assert.equal(unknown.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(calls, [listPath]);
});

test("same-owner list binds exact detail and displays only issued service-quote metadata", async (t) => {
  const { read, calls } = setup(t);
  const response = await read(selection);
  assert.equal(response.status, 200);
  const { cancellation, ...result } = await response.json();
  assert.match(cancellation?.snapshot ?? "", /^[a-f0-9]{64}$/);
  assert.deepEqual(result, {
    detail: { summary, handedOverAt: at, timeline: [{ status: "SUBMITTED", occurredAt: submittedAt }],
      evidence: [{ evidenceId: otherId, evidenceNote: "Previous note", createdAt: at }] },
    quotes: { state: "ready", items: [{
      id: quoteId, quoteNo: quote.quoteNo, versionNo: 1, status: "ISSUED", totalAmount: 530000,
      currency: "VND", issuedAt: at,
    }] },
  });
  assert.deepEqual(calls, [listPath, detailPath, quotePath]);
});

test("claim detail returns the estimated completion date without exposing internal scheduling data", async (t) => {
  const { read, override } = setup(t);
  override.set(detailPath, () => envelope({ ...detail, estimatedCompletionDate: "2026-12-20", targetCompletionAt: at }));
  const response = await read(selection);
  assert.equal(response.status, 200);
  const { detail: disclosed } = await response.json();
  assert.equal(disclosed.estimatedCompletionDate, "2026-12-20");
  assert.equal(disclosed.targetCompletionAt, undefined);
  override.set(detailPath, () => envelope({ ...detail, estimatedCompletionDate: "2026-02-30" }));
  assert.equal((await (await read(selection)).json()).detail.estimatedCompletionDate, undefined);
});

test("claim eligibility exposes the exact ring's benefit period, remaining visits and service scope", async (t) => {
  const { read, calls, override } = setup(t);
  const until = "2027-03-02T15:25:00.000Z";
  const period = { startsAt: at, endsAt: until, used: 1, limit: 2 };
  override.set(eligibilityPath, () => envelope({
    handedOverAt: at, warranty: { until, coveredAtSubmission: true },
    directReturn: { until }, plan: { planCode: "POLISHING_3Y", status: "ACTIVE", endsAt: until, currentPeriod: period,
      usableAtSubmission: true, planId: otherId },
    ownerCustomerIdentityId: otherId,
  }));
  const serviceCoverage = { claimId, ringItemId, coveredServices: ["STANDARD_POLISHING"], excludedServices: ["RESIZE"],
    plan: { planCode: "POLISHING_3Y", ringItemId }, periodStartsAt: at, periodEndsAt: until, maxBenefits: 2, remaining: 1 };
  override.set(serviceCoveragePath, () => envelope(serviceCoverage));
  const response = await read(`${selection}&eligibility=summary`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    claimId, eligibility: {
      warranty: { until, coveredAtSubmission: true }, directReturn: { until, openAtSubmission: false },
      plan: { planCode: "POLISHING_3Y", usableAtSubmission: true, status: "ACTIVE", endsAt: until, currentPeriod: period,
        coverage: { coveredServices: ["STANDARD_POLISHING"], excludedServices: ["RESIZE"], availableVisits: 1 } },
    },
  });
  assert.deepEqual(calls, [listPath, detailPath, eligibilityPath, serviceCoveragePath]);
  override.set(serviceCoveragePath, () => envelope({ ...serviceCoverage, ringItemId: otherId }));
  const { eligibility } = await (await read(`${selection}&eligibility=summary`)).json();
  assert.equal(eligibility.plan.coverage, undefined);
  assert.deepEqual(eligibility.plan.currentPeriod, period);
  override.set(serviceCoveragePath, () => envelope({ ...serviceCoverage, remaining: undefined }));
  const exhausted = await (await read(`${selection}&eligibility=summary`)).json();
  assert.equal(exhausted.eligibility.plan.coverage.availableVisits, 0);
  calls.length = 0;
  assert.equal((await read(`page=2&claim=${otherId}&eligibility=summary`)).status, 404);
  assert.deepEqual(calls, [listPath]);
  assert.equal((await read("page=2&eligibility=summary")).status, 400);
  override.set(eligibilityPath, () => envelope({ handedOverAt: submittedAt,
    warranty: { until }, directReturn: { until }, plan: null }));
  assert.equal((await read(`${selection}&eligibility=summary`)).status, 502);
  calls.length = 0;
  override.set(eligibilityPath, () => envelope({ handedOverAt: at, warranty: { until }, directReturn: { until }, plan: null }));
  assert.equal((await (await read(`${selection}&eligibility=summary`)).json()).eligibility.plan, null);
  assert.deepEqual(calls, [listPath, detailPath, eligibilityPath]);
});

test("cross-claim or mismatched ring/order summary blocks detail and no quote call occurs", async (t) => {
  const { read, calls, override } = setup(t);
  for (const field of ["claimId", "orderId", "ringItemId"]) {
    override.set(detailPath, () => envelope({ ...detail, summary: { ...claim, [field]: otherId } }));
    assert.equal((await read(selection)).status, 404);
    assert.deepEqual(calls.splice(0), [listPath, detailPath]);
  }
  override.set(detailPath, () => new Response(null, { status: 403 }));
  assert.equal((await read(selection)).status, 404);
  assert.deepEqual(calls, [listPath, detailPath]);
});

test("quote denial, loss or mismatched optional IDs leaves authorized claim detail available", async (t) => {
  const { read, override } = setup(t);
  for (const quoteReply of [
    () => new Response(null, { status: 503 }),
    () => new Response(null, { status: 403 }),
    () => envelope({ quotes: [{ ...quote, claimId: otherId }] }),
    () => envelope({ quotes: [{ ...quote, orderId: otherId }] }),
  ]) {
    override.set(quotePath, quoteReply);
    const reply = await read(selection);
    assert.equal(reply.status, 200);
    const result = await reply.json();
    assert.equal(result.detail.summary.claimId, claimId);
    assert.deepEqual(result.quotes, { state: "unavailable" });
  }
  override.set(quotePath, () => envelope({}));
  assert.deepEqual((await (await read(selection)).json()).quotes, { state: "ready", items: [] });
});

test("upstream authorization and caller abort failures do not expose an in-flight claim", async (t) => {
  const { read, override, calls } = setup(t);
  override.set(listPath, () => new Response(null, { status: 401 }));
  assert.equal((await read("page=2")).status, 401);
  override.set(listPath, () => new Response(null, { status: 403 }));
  assert.equal((await read("page=2")).status, 403);
  override.set(listPath, () => envelope([claim], meta));
  override.set(quotePath, () => new Response(null, { status: 401 }));
  assert.equal((await read(selection)).status, 401);
  const controller = new AbortController();
  override.set(detailPath, ({ signal }) => {
    controller.abort();
    assert.equal(signal.aborted, true);
    return envelope(detail);
  });
  calls.length = 0;
  assert.equal((await read(selection, undefined, controller.signal)).status, 502);
  assert.deepEqual(calls, [listPath, detailPath]);
});

test("evidence forwards exact owned claim and request ID, projects receipt and permits same-content retry", async (t) => {
  const { submit, override, calls } = setup(t);
  let count = 0;
  override.set(evidencePath, (init) => {
    assert.equal(new Headers(init.headers).get("Content-Type"), "application/json");
    assert.deepEqual(JSON.parse(init.body), { requestId, evidenceNote: note });
    if (++count === 1) return new Response(null, { status: 503 });
    return Response.json({ statusCode: 201, data: { evidenceId: requestId, createdAt: at, secret: "private" } }, { status: 201 });
  });
  const input = { claimId, page: 2, requestId, evidenceNote: ` ${note} ` };
  assert.equal((await submit(input)).status, 502);
  const accepted = await submit(input);
  assert.equal(accepted.status, 201);
  assert.equal(accepted.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await accepted.json(), { evidenceId: requestId, createdAt: at });
  assert.deepEqual(calls.splice(0), [listPath, detailPath, evidencePath, listPath, detailPath, evidencePath]);

  override.set(detailPath, () => envelope({ ...detail, summary: { ...claim, status: "CLOSED" },
    evidence: [{ evidenceId: requestId, evidenceNote: note, createdAt: at }] }));
  assert.equal((await submit(input)).status, 201);
  assert.deepEqual(calls.splice(0), [listPath, detailPath]);
  assert.equal((await submit({ ...input, evidenceNote: "Different note" })).status, 409);
  assert.deepEqual(calls, [listPath, detailPath]);
});

test("evidence rejects unsafe scope or payload before mutating and rejects a mismatched receipt", async (t) => {
  const { submit, override, calls } = setup(t);
  const input = { claimId, page: 2, requestId, evidenceNote: note };
  assert.equal((await submit(input, { origin: "https://other.example" })).status, 403);
  assert.equal((await submit(input, { accountCookie: "" })).status, 401);
  assert.equal((await submit(input, { type: "text/plain" })).status, 400);
  for (const body of [{ ...input, requestId: "bad" }, { ...input, evidenceNote: " " }, { ...input, evidenceNote: "x".repeat(1001) },
    { ...input, photo: "https://storage.example.test" }]) {
    assert.equal((await submit(body)).status, 400);
  }
  assert.deepEqual(calls, []);
  assert.equal((await submit({ ...input, claimId: otherId })).status, 404);
  assert.deepEqual(calls.splice(0), [listPath]);
  override.set(detailPath, () => envelope({ ...detail, summary: { ...claim, ringItemId: otherId } }));
  assert.equal((await submit(input)).status, 404);
  assert.deepEqual(calls.splice(0), [listPath, detailPath]);
  override.delete(detailPath);
  override.set(evidencePath, () => Response.json({ statusCode: 201, data: { evidenceId: otherId, createdAt: at } }, { status: 201 }));
  assert.equal((await submit(input)).status, 502);
  assert.deepEqual(calls, [listPath, detailPath, evidencePath]);
});

function enableAcceptance(override) {
  override.set(detailPath, () => envelope({ ...detail, summary: { ...claim, status: "RESOLUTION_IN_PROGRESS" } }));
  override.set(quotePath, () => envelope({ quotes: [payableQuote] }));
}

test("declined service quotes show pending service refunds and cannot reopen earlier acceptance", async (t) => {
  const { read, override, calls } = setup(t);
  enableAcceptance(override);
  override.set(quotePath, () => envelope({ quotes: [
    { ...payableQuote, id: otherId, versionNo: 2, status: "DECLINED", declinedReason: "private quote reason",
      paidAmount: 500000, carriedOverAmount: 0, amountDue: 530000, pendingRefundAmount: 500000 },
    payableQuote,
  ] }));
  const response = await read(selection);
  assert.equal(response.status, 200);
  const { quotes } = await response.json();
  assert.deepEqual(quotes.items.map(({ id, status }) => ({ id, status })), [
    { id: otherId, status: "DECLINED" }, { id: quoteId, status: "ISSUED" },
  ]);
  assert.equal(quotes.items[0].balance.pendingRefundAmount, 500000);
  assert.equal(quotes.review, undefined);
  assert.doesNotMatch(JSON.stringify(quotes), /private quote reason/);
  assert.deepEqual(calls, [listPath, detailPath, quotePath]);
});

test("the owned claim shows exact current VND balances and leaves earlier or ambiguous quotes read-only", async (t) => {
  const { read, override, calls } = setup(t);
  const previous = { ...payableQuote, status: "SUPERSEDED", paidAmount: 500000, carriedOverAmount: 0, amountDue: 30000, pendingRefundAmount: 0 };
  const accepted = { ...payableQuote, id: otherId, versionNo: 2, status: "ACCEPTED", acceptedAt: at,
    paidAmount: 500000, carriedOverAmount: 450000, amountDue: 80000, pendingRefundAmount: 50000, checkoutUrl: "private-checkout" };
  override.set(quotePath, () => envelope({ quotes: [previous, accepted] }));
  const { quotes } = await (await read(selection)).json();
  assert.equal(quotes.items[0].balance, undefined);
  assert.deepEqual(quotes.items[1].balance, { paidAmount: 500000, carriedOverAmount: 450000, amountDue: 80000, pendingRefundAmount: 50000 });
  assert.doesNotMatch(JSON.stringify(quotes), /private-checkout|review/);
  assert.deepEqual(calls.splice(0), [listPath, detailPath, quotePath]);

  for (const invalid of [
    { ...accepted, pendingRefundAmount: undefined }, { ...accepted, paidAmount: -1 },
    { ...accepted, carriedOverAmount: 600000 }, { ...accepted, currency: "USD" },
    { ...accepted, status: "ISSUED", validUntil: at },
  ]) {
    override.set(quotePath, () => envelope({ quotes: [previous, invalid] }));
    const invalidResult = await (await read(selection)).json();
    assert.equal(invalidResult.quotes.items[1].balance, undefined);
  }
  override.set(quotePath, () => envelope({ quotes: [accepted, { ...previous, versionNo: 2 }] }));
  assert.ok((await (await read(selection)).json()).quotes.items.every(({ balance }) => !balance));
  override.set(quotePath, () => envelope({ quotes: [accepted, { status: "DRAFT", versionNo: 3 }] }));
  assert.equal((await (await read(selection)).json()).quotes.items[0].balance.amountDue, 80000);
});

test("quote acceptance reviews the exact scope and charges, posts the exact owned quote and validates its receipt", async (t) => {
  const { read, submit, override, calls } = setup(t);
  enableAcceptance(override);
  const { quotes } = await (await read(selection)).json();
  assert.deepEqual(quotes.review.terms, {
    quoteId, ringItemId, subtotalAmount: 520000, deliveryAmount: 30000, adjustmentAmount: -20000,
    items: [{ id: requestId, description: "Standard polishing", quantity: 1, unitAmount: 520000, lineAmount: 520000 }],
  });
  assert.doesNotMatch(JSON.stringify(quotes), /do-not-return/);
  const input = { action: "acceptQuote", claimId, page: 2, quoteId, snapshot: quotes.review.snapshot, confirmed: true };
  calls.length = 0;
  for (const status of [200, 201]) {
    override.set(acceptancePath, (init) => {
      assert.equal(init.body, undefined);
      override.set(quotePath, () => envelope({ quotes: [{ ...payableQuote, acceptedAt: at, status: "ACCEPTED" }] }));
      return Response.json({
        statusCode: status, data: { success: true, quoteId, status: "ACCEPTED", acceptedAt: at, secret: "do-not-return" },
      }, { status });
    });
    const response = await submit(input);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    assert.deepEqual(await response.json(), { quoteId, acceptedAt: at });
    assert.deepEqual(calls.splice(0), [listPath, detailPath, quotePath, acceptancePath, quotePath]);
    enableAcceptance(override);
  }
  override.set(acceptancePath, () => envelope({ success: true, quoteId: otherId, status: "ACCEPTED", acceptedAt: at }));
  assert.equal((await submit(input)).status, 502);
});

test("acceptance never mutates unsigned, stale, mismatched or non-actionable quote reviews", async (t) => {
  const { read, submit, override, calls } = setup(t);
  enableAcceptance(override);
  const { quotes: { review } } = await (await read(selection)).json();
  const input = { action: "acceptQuote", claimId, page: 2, quoteId, snapshot: review.snapshot, confirmed: true };
  calls.length = 0;
  assert.equal((await submit(input, { origin: "https://other.example" })).status, 403);
  assert.equal((await submit({ ...input, confirmed: false })).status, 400);
  assert.deepEqual(calls, []);

  for (const quotes of [
    [{ ...payableQuote, claimId: otherId }],
    [{ ...payableQuote, items: [{ ...payableQuote.items[0], ringItemId: otherId }] }],
    [{ ...payableQuote, totalAmount: 520000 }],
    [{ ...payableQuote, items: [{ ...payableQuote.items[0], description: "Another service" }] }],
    [{ ...payableQuote, validUntil: at }],
    [{ ...payableQuote, status: "ACCEPTED", acceptedAt: at, totalAmount: 520000 }],
    [payableQuote, { ...payableQuote, id: otherId, versionNo: 2, status: "SUPERSEDED" }],
  ]) {
    override.set(quotePath, () => envelope({ quotes }));
    assert.equal((await submit(input)).status, 409);
    assert.deepEqual(calls.splice(0), [listPath, detailPath, quotePath]);
  }
  for (const status of ["DECISION_PENDING", "CLOSED"]) {
    override.set(detailPath, () => envelope({ ...detail, summary: { ...claim, status } }));
    assert.equal((await submit(input)).status, 409);
    assert.deepEqual(calls.splice(0), [listPath, detailPath]);
  }
});

test("first service quote review handles omitted zero charges and recovers an interrupted acceptance with the same terms", async (t) => {
  const { read, submit, override, calls } = setup(t);
  enableAcceptance(override);
  const first = { ...payableQuote, deliveryAmount: undefined, adjustmentAmount: undefined, totalAmount: 520000 };
  override.set(quotePath, () => envelope({ quotes: [first] }));
  const { quotes: { review } } = await (await read(selection)).json();
  assert.equal(review.terms.deliveryAmount, 0);
  assert.equal(review.terms.adjustmentAmount, 0);
  const command = { action: "acceptQuote", claimId, page: 2, quoteId, snapshot: review.snapshot, confirmed: true };
  override.set(acceptancePath, () => {
    override.set(quotePath, () => envelope({ quotes: [{ ...first, status: "ACCEPTED", acceptedAt: at }] }));
    throw new Error("interrupted");
  });
  assert.deepEqual(await (await submit(command)).json(), { quoteId, acceptedAt: at });
  assert.deepEqual(await (await submit(command)).json(), { quoteId, acceptedAt: at });
  assert.equal(calls.filter((path) => path === acceptancePath).length, 1);
});

test("a revised service quote reviews and accepts the latest terms with verified credit", async (t) => {
  const { read, submit, override, calls } = setup(t);
  enableAcceptance(override);
  const earlier = { ...payableQuote, id: otherId, status: "SUPERSEDED", acceptedAt: at };
  const revised = { ...payableQuote, versionNo: 2, paidAmount: 300_000, carriedOverAmount: 300_000,
    amountDue: payableQuote.totalAmount - 300_000, pendingRefundAmount: 0 };
  override.set(quotePath, () => envelope({ quotes: [earlier, revised] }));
  const { quotes } = await (await read(selection)).json();
  assert.deepEqual(quotes.review.terms.balance, {
    paidAmount: 300_000, carriedOverAmount: 300_000, amountDue: payableQuote.totalAmount - 300_000, pendingRefundAmount: 0,
  });
  const action = { action: "acceptQuote", claimId, page: 2, quoteId, snapshot: quotes.review.snapshot, confirmed: true };
  override.set(quotePath, () => envelope({ quotes: [earlier, { ...revised, paidAmount: 0, carriedOverAmount: 0, amountDue: revised.totalAmount }] }));
  assert.equal((await submit(action)).status, 409);
  assert.ok(!calls.includes(acceptancePath));
  override.set(quotePath, () => envelope({ quotes: [earlier, revised] }));
  override.set(acceptancePath, () => {
    override.set(quotePath, () => envelope({ quotes: [earlier, { ...revised, status: "ACCEPTED", acceptedAt: at }] }));
    throw new Error("acceptance reply lost");
  });
  assert.deepEqual(await (await submit(action)).json(), { quoteId, acceptedAt: at });
  assert.equal(calls.filter((path) => path === acceptancePath).length, 1);
});
