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
      title, profile: "", material: "18K Yellow Gold", gemstone: "", size: "14", brief: { prompt: "Raw customer request" },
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

test("My Designs recovers verification failures and isolates saved designs on account changes", async ({ page }) => {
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
  await page.goto(origin + "/account/designs", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Your account couldn’t be verified.")).toBeVisible({timeout:20000});
  await expect(page.locator("[data-rotate]")).toHaveCount(0);
  status = "signed-in";
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator("[data-rotate]")).toHaveCount(4);
  currentAccount = { ...account, id: "concept-d-other-owner" };
  await page.evaluate(() => window.dispatchEvent(new Event("session-changed")));
  await expect(page.getByRole("heading", { name: "Your collection starts here" })).toBeVisible();
  await expect(page.locator("[data-rotate]")).toHaveCount(0);
  status = "signed-out";
  await page.evaluate(() => window.dispatchEvent(new Event("session-changed")));
  await expect(page.getByText(/Sign in to open your saved designs/)).toBeVisible();
});

for (const width of [1920, 414]) {
  test(`My Designs searches only after submit and restores the pool at ${width}px`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: width === 414 ? "dark" : "light" });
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
    await page.goto(origin + "/account/designs");
    const rings = page.locator("[data-rotate]");
    await expect(rings).toHaveCount(4);
    await expect(page.locator("[data-pool]")).toHaveAttribute("data-busy","false",{timeout:35000});
    await page.getByRole("button", {name:"Search designs"}).click();
    const input = page.getByLabel("Design name");
    await input.fill("dau an");
    await expect(rings).toHaveCount(4);
    await input.press("Enter");
    await expect(rings).toHaveCount(1);
    await page.getByText("Dấu Ấn Kỷ Niệm", {exact:true}).click();
    await expect(page.locator("#pool-title")).toHaveText("Dấu Ấn Kỷ Niệm");
    const brief = page.getByRole("tab", { name: "Design brief" });
    const panel = page.getByRole("tabpanel");
    await expect(panel).toContainText("Material");
    await brief.click();
    await expect(panel).toHaveText("A softly sculpted ring body");
    await page.getByRole("tab", { name: "Specifications" }).click();
    await expect(panel).toContainText("Material");
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-design-sheet]")).toHaveCount(0);
    await page.getByRole("button", {name:"Filter by status"}).click();
    await page.getByRole("menuitemradio", {name:"Awaiting quote"}).click();
    await expect(rings).toHaveCount(0);
    await page.getByRole("button", {name:"Clear search and filters"}).click();
    await expect(rings).toHaveCount(4);
  });
}
