import { expect, test } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { saveOriginalDesign } from "../lib/catalog/original-design-draft";
import { initialRingId, savedPresetScope, writeStudioDraft } from "../lib/catalog/studio-draft";

const origin = process.env.MEMORA_UI_ORIGIN ?? "http://localhost:5176";
const account = { id: "concept-d-qa", email: "concept@example.invalid", fullName: "Concept QA" };
const owner = "account-" + createHash("sha256").update(`memora-studio-draft-v1:${account.id}`).digest("hex");
const id = (n: number) => "20000000-0000-4000-8000-" + String(n).padStart(12, "0");

function fixture() {
  const records: Record<string, string> = {};
  const storage: Storage = {
    get length() { return Object.keys(records).length; },
    getItem: (key: string) => records[key] ?? null,
    setItem: (key: string, value: string) => { records[key] = value; },
    key: (index: number) => Object.keys(records)[index] ?? null,
    removeItem: (key: string) => { delete records[key]; },
    clear: () => { for (const key of Object.keys(records)) delete records[key]; },
  };
  const now = Date.now() - 1000;
  for (let n = 1; n <= 11; n++) {
    const reference = id(100 + n);
    const title = n === 11 ? "Dấu Ấn Kỷ Niệm" : n === 10 ? "River Study" : `Band study ${n}`;
    saveOriginalDesign(storage, owner, id(n), {
      title, profile: "", material: "18K Yellow Gold", gemstone: "", size: "14", brief: { prompt: "A softly sculpted ring body" },
      shapeSession: n < 10 ? undefined : {
        attempts: [{
          id: reference, designId: id(n), prompt: "A softly sculpted ring body", referenceIds: [], status: "succeeded",
          engine: "meshy", artifact: { kind: "generated-glb", assetId: reference, version: 1, meshCount: 1 },
        }], selectedId: reference, configurations: {},
      },
    }, now + n, true);
  }
  for (let n = 1; n <= 3; n++) {
    const templateId = id(200 + n);
    const scope = savedPresetScope(owner, templateId, "default");
    writeStudioDraft(storage, scope, { templateId, title: `Needs sizing ${n}`, active: initialRingId, rings: [{
      kind: "design", id: initialRingId, templateId, templateCode: "BAR_001_SW", step: "size",
      configuration: { variantId: id(300 + n), size: "14", stones: [], includeMemory: false, includeCare: false, styles: {},
        review: { version: 1, sizeUnverified: true, certificates: [] } },
    }] }, now + 100 + n, true, true);
  }
  return records;
}

test.use({ launchOptions: { args: ["--enable-webgl", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } });

test("Concept D recovers verification failures and isolates saved designs on account changes", async ({ page }) => {
  await page.addInitScript((records) => {
    for (const [key, value] of Object.entries(records)) localStorage.setItem(key, value);
  }, fixture());
  let status: "unavailable" | "signed-in" | "signed-out" = "unavailable";
  let currentAccount = account;
  await page.route("**/api/**", (route) => {
    if (new URL(route.request().url()).pathname !== "/api/account/session") return route.abort();
    if (status === "unavailable") return route.fulfill({ status: 503, json: { error: "Unavailable" } });
    return route.fulfill({ json: status === "signed-in" ? { state: status, account: currentAccount } : { state: status } });
  });
  await page.goto(origin + "/cart?tab=designs", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Your account couldn’t be verified.")).toBeVisible();
  await expect(page.locator("[data-draft-select]")).toHaveCount(0);
  status = "signed-in";
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible();
  await page.getByRole("button", { name: "Ordered designs" }).click();
  await expect(page.getByRole("heading", { name: "Ordered design links unavailable" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "View orders" })).toHaveAttribute("href", "/orders");
  await page.getByRole("button", { name: "Back to all designs" }).click();
  await expect(page.locator("[data-draft-select]")).toHaveCount(10);
  currentAccount = { ...account, id: "concept-d-other-owner" };
  await page.evaluate(() => window.dispatchEvent(new Event("session-changed")));
  await expect(page.getByRole("heading", { name: "Your collection starts here" })).toBeVisible();
  await expect(page.locator("[data-draft-select]")).toHaveCount(0);
  status = "signed-out";
  await page.evaluate(() => window.dispatchEvent(new Event("session-changed")));
  await expect(page.getByText("Sign in to view designs saved for your account on this device.")).toBeVisible();
});

for (const width of [1440, 390]) {
  test(`Concept D groups actionable drafts and reuses the exact preview in Theatre at ${width}px`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: width === 390 ? "dark" : "light" });
    await page.addInitScript((records) => {
      for (const [key, value] of Object.entries(records)) localStorage.setItem(key, value);
    }, fixture());
    const [band, signet] = await Promise.all([
      readFile("public/showcase/atelier/house-bar.glb"), readFile("public/showcase/atelier/house-signet.glb"),
    ]);
    await page.route("**/api/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/api/account/session") return route.fulfill({ json: { state: "signed-in", account } });
      if (path.startsWith("/api/studio/generation/")) {
        return route.fulfill({ body: path.includes(id(111)) ? band : signet, contentType: "model/gltf-binary" });
      }
      return route.abort();
    });
    await page.goto(origin + "/cart?tab=designs");
    const attention = page.locator("#attention-list li");
    await expect(attention).toHaveCount(2);
    await expect(page.locator("[data-draft-select]")).toHaveCount(10);
    await page.getByRole("button", { name: "View all (3)" }).click();
    await expect(attention).toHaveCount(3);
    await page.getByRole("button", { name: "Show less" }).click();
    await page.getByRole("button", { name: "Preview River Study" }).scrollIntoViewIfNeeded();
    await expect(page.locator('[data-design-thumbnail="ready"]').nth(1)).toBeVisible({ timeout: 35_000 });
    await page.getByRole("button", { name: "Preview Dấu Ấn Kỷ Niệm" }).click();
    const expand = page.getByRole("button", { name: "Expand view" });
    await expand.click();
    const dialog = page.getByRole("dialog", { name: /Design Theatre/ });
    await expect(dialog.getByText("1 of 2 previews on this page")).toBeVisible();
    await dialog.getByRole("button", { name: "Next preview" }).click();
    await expect(dialog.getByRole("heading", { name: "River Study" })).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Continue designing" })).toHaveAttribute("href", `/design/new/${id(10)}?entry=designs`);
    await dialog.getByRole("button", { name: "Preview 2: River Study" }).focus();
    await page.keyboard.press("Home");
    await expect(dialog.getByRole("heading", { name: "Dấu Ấn Kỷ Niệm" })).toBeVisible();
    await page.keyboard.press("End");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(expand).toBeFocused();
    await expect(page.locator("#design-preview-title")).toHaveText("River Study");
    await page.getByRole("button", { name: width >= 1160 ? "Close preview" : "Back to My Designs" }).click();
    await page.getByRole("button", { name: "Next page" }).click();
    await expect(page.getByText("Showing 9–11 of 11 designs")).toBeVisible();
    await page.getByRole("searchbox").fill("dau an");
    await expect(page.locator("[data-draft-select]")).toHaveCount(1);
    await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeHidden();
    await page.getByRole("button", { name: "Preview Dấu Ấn Kỷ Niệm" }).click();
    await expand.click();
    await expect(dialog.getByText("1 of 1 previews on this page")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Previous preview" })).toBeDisabled();
    await expect(dialog.getByRole("button", { name: "Next preview" })).toBeDisabled();
  });
}
