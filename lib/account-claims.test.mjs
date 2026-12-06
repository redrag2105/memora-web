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
const evidencePath = `${detailPath}/evidence`;
const acceptancePath = `${quotePath}/${quoteId}/accept`;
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
  const settings = { MEMORA_ACCOUNT_API_BASE_URL: base, MEMORA_ACCOUNT_SESSION_SECRET: secret,
    MEMORA_ACCOUNT_CLAIM_QUOTE_ACCEPTANCE: "false" };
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
    assert.ok(url.startsWith(base));
    const path = url.slice(base.length);
    calls.push(path);
    const headers = new Headers(init.headers);
    assert.equal(init.method ?? "GET", [evidencePath, acceptancePath].includes(path) ? "POST" : "GET");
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
  return { override, calls, read(query, accountCookie = cookie, signal) {
    return route.GET(new Request(`https://web.example/api/account/claims?${query}`, {
      signal, headers: { Cookie: `${accountCookie}; guest=not-an-account`, Authorization: "Bearer injected", "x-guest-session-id": "injected" },
    }));
  }, submit(body, { accountCookie = cookie, origin = "https://web.example", type = "application/json" } = {}) {
    return route.POST(new Request("https://web.example/api/account/claims", {
      method: "POST", headers: { Origin: origin, Cookie: accountCookie, "Content-Type": type }, body: JSON.stringify(body),
    }));
  } };
}

test("claim list has exact paging, projects safe fields and never loads another Account product", async (t) => {
  const { read, calls, override } = setup(t);
  const response = await read("page=2");
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await response.json(), { claims: [summary], page: 2, totalPages: 2 });
  assert.deepEqual(calls.splice(0), [listPath]);
  override.set(listPath, () => envelope([claim], { ...meta, page: 1 }));
  assert.equal((await read("page=2")).status, 502);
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
  const result = await response.json();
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
  process.env.MEMORA_ACCOUNT_CLAIM_QUOTE_ACCEPTANCE = "true";
  override.set(detailPath, () => envelope({ ...detail, summary: { ...claim, status: "DECISION_PENDING" } }));
  override.set(quotePath, () => envelope({ quotes: [payableQuote] }));
}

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
      return Response.json({
        statusCode: status, data: { success: true, quoteId, status: "ACCEPTED", acceptedAt: at, secret: "do-not-return" },
      }, { status });
    });
    const response = await submit(input);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    assert.deepEqual(await response.json(), { quoteId, acceptedAt: at });
    assert.deepEqual(calls.splice(0), [listPath, detailPath, quotePath, acceptancePath]);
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
  process.env.MEMORA_ACCOUNT_CLAIM_QUOTE_ACCEPTANCE = "false";
  assert.equal((await submit(input)).status, 404);
  assert.deepEqual(calls, []);
  enableAcceptance(override);

  for (const quotes of [
    [{ ...payableQuote, claimId: otherId }],
    [{ ...payableQuote, items: [{ ...payableQuote.items[0], ringItemId: otherId }] }],
    [{ ...payableQuote, totalAmount: 520000 }],
    [{ ...payableQuote, items: [{ ...payableQuote.items[0], description: "Another service" }] }],
    [{ ...payableQuote, validUntil: at }],
    [{ ...payableQuote, status: "ACCEPTED", acceptedAt: at }],
    [payableQuote, { ...payableQuote, id: otherId, versionNo: 2, status: "SUPERSEDED" }],
  ]) {
    override.set(quotePath, () => envelope({ quotes }));
    assert.equal((await submit(input)).status, 409);
    assert.deepEqual(calls.splice(0), [listPath, detailPath, quotePath]);
  }
  override.set(detailPath, () => envelope({ ...detail, summary: { ...claim, status: "CLOSED" } }));
  assert.equal((await submit(input)).status, 409);
  assert.deepEqual(calls.splice(0), [listPath, detailPath]);
});
