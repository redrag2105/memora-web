import { test } from "node:test";
import assert from "node:assert/strict";
import { projectStudioMemoryRecord } from "./studio-memory-draft.ts";

const scope = { owner: `account-${"a".repeat(64)}`, design: "8ab43a2d-5520-4edf-a884-901235000004" };
const revision = "a4ccfbd0-6751-4faa-8c9e-f3c8d8590001";
const now = 1_000_000;
const photo = new File([new Uint8Array([0xff, 0xd8, 0xff])], "fixture.jpg", { type: "image/jpeg" });
const value = { timing: "design", visible: { FINGERPRINT: false, SOUNDWAVE: true }, envelope: "rose-keepsake",
  letter: { id: "pocket-sunshine", version: 1, draft: { text: { title: { value: "Gửi em", baseline: "" } },
    photos: { photo_main: { value: { file: photo, crop: { x: 1, y: -1, scale: 1.3 } } } } } } };
const record = { key: JSON.stringify([scope.owner, scope.design]), ...scope, version: 1, revision, expiresAt: now + 100, value };

test("device Memory scope prevents reuse by another ring, owner or expired session", () => {
  assert.equal(projectStudioMemoryRecord(record, scope, now)?.revision, revision);
  assert.equal(projectStudioMemoryRecord(record, { ...scope, owner: `account-${"b".repeat(64)}` }, now), undefined);
  assert.equal(projectStudioMemoryRecord(record, { ...scope, design: revision }, now), undefined);
  assert.equal(projectStudioMemoryRecord(record, scope, record.expiresAt), undefined);
});

test("legacy Studio, Product Detail, and checkout drafts keep separate namespaces for an identical owner and ID", () => {
  const product = { ...scope, source: "product" };
  const checkout = { ...scope, source: "checkout" };
  const productRecord = { ...record, ...product, key: JSON.stringify([scope.owner, scope.design, product.source]) };
  const checkoutRecord = { ...record, ...checkout, key: JSON.stringify([scope.owner, scope.design, checkout.source]) };
  assert.equal(projectStudioMemoryRecord(productRecord, product, now)?.revision, revision);
  assert.equal(projectStudioMemoryRecord(checkoutRecord, checkout, now)?.revision, revision);
  assert.equal(projectStudioMemoryRecord(record, product, now), undefined);
  assert.equal(projectStudioMemoryRecord(productRecord, checkout, now), undefined);
  assert.equal(projectStudioMemoryRecord(checkoutRecord, scope, now), undefined);
});

test("device Memory preserves independent preferences and template crop without account view proofs", () => {
  const saved = projectStudioMemoryRecord(record, scope, now);
  assert.equal(saved.value.letter.draft.photos.photo_main.value.file, photo);
  assert.deepEqual(saved.value.letter.draft.photos.photo_main.value.crop, { x: 1, y: -1, scale: 1.3 });
  assert.deepEqual(saved.value.visible, { FINGERPRINT: false, SOUNDWAVE: true });
  const injected = { ...record, value: { ...value, letter: { ...value.letter, draft: { ...value.letter.draft, access: { view: "secret", expiresAt: now + 100 } } } } };
  assert.equal(projectStudioMemoryRecord(injected, scope, now), undefined);
});

test("device Memory refuses content outside the authored template and can defer without an order", () => {
  const wrong = { ...record, value: { ...value, letter: { ...value.letter, draft: { ...value.letter.draft,
    photos: { photo_2: value.letter.draft.photos.photo_main } } } } };
  assert.equal(projectStudioMemoryRecord(wrong, scope, now), undefined);
  assert.deepEqual(projectStudioMemoryRecord({ ...record, value: { timing: "deferred", visible: {} } }, scope, now)?.value,
    { timing: "deferred", visible: {} });
});

test("existing drafts open without resume metadata and current saves retain the editor position", () => {
  assert.equal(projectStudioMemoryRecord(record, scope, now)?.value.resume, undefined);
  const resume = { step: 2, tab: "engravings" };
  assert.deepEqual(projectStudioMemoryRecord({ ...record, value: { ...value, resume } }, scope, now)?.value.resume, resume);
  assert.equal(projectStudioMemoryRecord({ ...record, value: { ...value, resume: { ...resume, step: 5 } } }, scope, now), undefined);
});
