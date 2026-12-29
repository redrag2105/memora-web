import assert from "node:assert/strict";
import test from "node:test";
import { designFingerprint, studioBackup } from "./catalog/studio-checkpoint.ts";
import { studioDraftLifetime } from "./catalog/studio-draft.ts";

const record = (title, updatedAt = Date.now()) => JSON.stringify({ title, updatedAt });
function tab() {
  const entries = new Map();
  return {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: key => entries.delete(key),
  };
}

test("restoring a choice is clean even when timestamps, cursor and object key order change", () => {
  const first = designFingerprint({ size: 12, configurationCursor: 1, metal: "gold" });
  assert.equal(first, designFingerprint({ metal: "gold", updatedAt: 12, size: 12 }));
  assert.notEqual(first, designFingerprint({ metal: "gold", size: 13 }));
});

test("backup cannot touch the saved record, another scope or a latest-design pointer", () => {
  const storage = tab();
  const a = record("A"), b = record("B");
  storage.setItem("owner/design", a);
  const backup = studioBackup(storage, "owner/design", a);
  backup.setItem("owner/design", b);
  backup.setItem("latest", "B");
  assert.equal(storage.getItem("latest"), null);
  assert.equal(studioBackup(storage, "other/design", a).getItem("other/design"), null);
  assert.equal(studioBackup(storage, "owner/design", a).getItem("owner/design"), b);
  backup.removeItem("owner/design");
  assert.equal(backup.getItem("owner/design"), null);
  assert.equal(storage.getItem("owner/design"), a);
});

test("new checkpoint or deletion invalidates stale work permanently", () => {
  for (const next of [record("updated", 2), null]) {
    const storage = tab();
    const old = studioBackup(storage, "ring", record("saved", 1));
    old.setItem("ring", record("working"));
    assert.equal(studioBackup(storage, "ring", next).getItem("ring"), null);
    assert.equal(old.getItem("ring"), null);
  }
});

test("expired or malformed recovery does not block opening the saved design", () => {
  const backup = studioBackup(tab(), "ring", null);
  for (const value of ["invalid", record("expired", Date.now() - studioDraftLifetime)]) {
    backup.setItem("ring", value);
    assert.equal(backup.getItem("ring"), null);
  }
});
