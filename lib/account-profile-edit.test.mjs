import assert from "node:assert/strict";
import { test } from "node:test";
import { accountMonogram, applyLatestProfileFields, editProfileField, profileSection, reviewProfileDraft, startProfileDraft } from "./account-profile-edit.ts";
import { accountDestinations } from "./ui/profile-destinations.ts";

const original = { fullName: "Profile Test", phone: "0912345678" };

function edit(changes, current = original, baseline = original) {
  const draft = startProfileDraft(baseline);
  return reviewProfileDraft({ ...draft, values: { ...draft.values, ...changes } }, current);
}

test("a combined Profile patch trims input and sends only changed fields", () => {
  assert.deepEqual(edit({ fullName: " Profile Test " }).patch, {});
  assert.deepEqual(edit({ fullName: " Latest Profile " }).patch, { fullName: "Latest Profile" });
  assert.deepEqual(edit({ fullName: " Combined Edit ", phone: " +84 912 345 680 " }).patch,
    { fullName: "Combined Edit", phone: "+84 912 345 680" });
  assert.deepEqual(edit({ phone: " " }).patch, { phone: null });
  const noPhone = { fullName: original.fullName };
  assert.deepEqual(edit({ phone: "" }, noPhone, noPhone).patch, {});
});

test("the review enforces the name limit and Gateway Vietnamese number metadata", () => {
  assert.ok(edit({ fullName: "  " }).errors.fullName);
  assert.ok(edit({ fullName: "A".repeat(151) }).errors.fullName);
  assert.ok(edit({ phone: "123" }).errors.phone);
  assert.ok(edit({ phone: "+1 202 555 0101" }).errors.phone);
  for (const phone of ["0901234567", "+84 912 345 680", "024 3825 5999", ""]) {
    assert.deepEqual(edit({ phone }).errors, {});
  }
});

test("background refresh keeps edited input, incorporates untouched fields, and detects overlap", () => {
  const changedPhone = { ...original, phone: "0912345680" };
  const name = edit({ fullName: "Draft Profile" }, changedPhone);
  assert.deepEqual(name.patch, { fullName: "Draft Profile" });
  assert.equal(name.values.phone, changedPhone.phone);
  assert.deepEqual(name.conflicts, []);
  const overlapping = edit({ phone: "0912345681" }, changedPhone);
  assert.deepEqual(overlapping.conflicts, ["phone"]);
  assert.equal(overlapping.values.phone, "0912345681");
  const synced = edit({ phone: changedPhone.phone }, changedPhone);
  assert.equal(synced.dirty, false);
  assert.deepEqual(synced.conflicts, []);
  const opened = startProfileDraft(original);
  const editedAfterRefresh = editProfileField(opened, changedPhone, "phone", "0912345682");
  assert.deepEqual(reviewProfileDraft(editedAfterRefresh, changedPhone).conflicts, []);
  const editedBoth = { ...opened, values: { fullName: "Draft Name", phone: "0912345681" } };
  const resolved = applyLatestProfileFields(editedBoth, changedPhone, ["phone"]);
  assert.deepEqual(reviewProfileDraft(resolved, changedPhone).patch, { fullName: "Draft Name" });
});

test("workspace query values and the identity monogram use only recognized input", () => {
  assert.equal(profileSection("security"), "security");
  assert.equal(profileSection("details"), "details");
  assert.equal(profileSection(["security", "details"]), "account");
  assert.equal(profileSection("https://example.test"), "account");
  assert.equal(accountMonogram("  phạm "), "P");
  assert.equal(accountMonogram("  é "), "É");
  assert.equal(accountMonogram(""), "");
  assert.equal(accountDestinations(true).at(-1).href, "/consultation?view=account");
  assert.deepEqual(accountDestinations(false).map(({ href }) => href), ["/orders", "/account/designs", "/account/jewelry", "/account/memory", "/account/claims"]);
});
