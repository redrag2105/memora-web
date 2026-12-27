import assert from "node:assert/strict";
import test from "node:test";
import { accountDestination } from "./account-destination.ts";
import { storefrontDestination } from "./storefront-routes.ts";
import { listOriginalDesigns, readOriginalDesign, saveOriginalDesign } from "./catalog/original-design-draft.ts";
import { studioDraftLifetime } from "./catalog/studio-draft.ts";

const original = "20000000-0000-4000-8000-000000000001";
const second = "20000000-0000-4000-8000-000000000002";
const owner = `account-${"a".repeat(64)}`;
const other = `account-${"b".repeat(64)}`;
const draft = { title: "Keepsake", profile: "Low profile", material: "", gemstone: "", brief: { prompt: "A ring inspired by family." } };

test("an original-design sign-in only resumes a validated independent workspace", () => {
  assert.equal(accountDestination(`/design/new/${original}`), `/design/new/${original}`);
  assert.equal(accountDestination(`/design/new/${original}?entry=designs`), `/design/new/${original}?entry=designs`);
  assert.equal(accountDestination(`/design/new/${original}?entry=designs&entry=designs`), undefined);
  assert.equal(accountDestination(`/design/new/${original}?variant=${second}`), undefined);
  assert.equal(accountDestination("/design/new/unknown"), undefined);
  assert.equal(accountDestination(`//elsewhere.test/design/new/${original}`), undefined);
  assert.equal(storefrontDestination("/design"), null);
  assert.equal(storefrontDestination("/design/new"), null);
  assert.equal(storefrontDestination(`/design/new/${original}`), null);
  assert.equal(storefrontDestination("/design/new/unknown"), "/collection");
});

test("original drafts recover only their owner and design and expire on the existing Studio schedule", () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value),
    key: index => [...data.keys()][index], get length() { return data.size; } };
  const now = Date.now();
  saveOriginalDesign(storage, owner, original, draft, now - 1000);
  saveOriginalDesign(storage, owner, second, { ...draft, title: "Other design" }, now);
  assert.deepEqual(readOriginalDesign(storage, owner, original, now)?.draft, draft);
  assert.equal(readOriginalDesign(storage, other, original, now), undefined);
  assert.equal(readOriginalDesign(storage, owner, original, now + studioDraftLifetime), undefined);
  assert.deepEqual(listOriginalDesigns(storage, owner).map(({ id }) => id), [second, original]);
  assert.deepEqual(listOriginalDesigns(storage, other), []);
  saveOriginalDesign(storage, owner, original, draft, now + 1, true);
  saveOriginalDesign(storage, owner, original, { ...draft, title: "Updated original" }, now + 2);
  const kept = readOriginalDesign(storage, owner, original, now + studioDraftLifetime + 2);
  assert.equal(kept.draft.title, "Updated original");
  assert.equal(kept.createdAt, now - 1000);
  assert.equal(kept.savedAt, now + 1);
  assert.equal(readOriginalDesign(storage, other, original, now + studioDraftLifetime + 2), undefined);
});

test("legacy explicit manual briefs recover without a selected model and retain their save date", () => {
  const records = new Map();
  const storage = { getItem: (key) => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
  const now = Date.now();
  const manual = { ...draft, shapeSession: { attempts: [], configurations: {}, localBriefSaved: true } };
  saveOriginalDesign(storage, owner, original, manual, now);
  const record = readOriginalDesign(storage, owner, original, now + studioDraftLifetime + 1);
  assert.equal(record.savedAt, now);
  assert.equal(record.draft.shapeSession.selectedId, undefined);
  saveOriginalDesign(storage, owner, original, { ...manual, title: "Updated brief" }, now + studioDraftLifetime + 1);
  assert.equal(readOriginalDesign(storage, owner, original, now + 2 * studioDraftLifetime).savedAt, now);
});
