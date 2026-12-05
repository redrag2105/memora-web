import assert from "node:assert/strict";
import test from "node:test";

import {
  BRAND,
  legacyStorageKey,
  readAndMigrateStorageValue,
  storageKey,
} from "./brand.ts";

class MemoryStorage {
  #values = new Map();

  getItem(key) {
    return this.#values.get(key) ?? null;
  }

  setItem(key, value) {
    this.#values.set(key, value);
  }

  removeItem(key) {
    this.#values.delete(key);
  }
}

test("Memora exposes one canonical product identity", () => {
  assert.deepEqual(BRAND, {
    name: "Memora",
    uppercaseName: "MEMORA",
    slug: "memora",
    projectName: "memora-web",
    urlScheme: "memora",
    designCodePrefix: "MEMORA",
  });
  assert.equal(storageKey("prototype.cart"), "memora.prototype.cart");
  assert.equal(legacyStorageKey("prototype.cart"), "bioring.prototype.cart");
});

test("legacy prototype storage is copied into the Memora namespace", () => {
  const storage = new MemoryStorage();
  storage.setItem("bioring.prototype.cart", "legacy-cart");

  const value = readAndMigrateStorageValue(storage, "memora.prototype.cart", [
    "bioring.prototype.cart",
  ]);

  assert.equal(value, "legacy-cart");
  assert.equal(storage.getItem("memora.prototype.cart"), "legacy-cart");
});

test("current Memora storage wins over legacy data", () => {
  const storage = new MemoryStorage();
  storage.setItem("memora.prototype.cart", "current-cart");
  storage.setItem("bioring.prototype.cart", "legacy-cart");

  const value = readAndMigrateStorageValue(storage, "memora.prototype.cart", [
    "bioring.prototype.cart",
  ]);

  assert.equal(value, "current-cart");
});
