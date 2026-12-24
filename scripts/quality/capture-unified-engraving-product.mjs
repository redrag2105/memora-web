import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium, expect } from "@playwright/test";

const [origin = "http://localhost:5176", output = "coverage/p3r2/product"] = process.argv.slice(2);
assert(["localhost", "127.0.0.1"].includes(new URL(origin).hostname));
const fixture = await readFile("coverage/p3r2/studio/synthetic-audio.wav");
const ring = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
const product = `${origin}/collection/aurelia/${ring}`;
const writes = [];
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "msedge", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 },
    recordVideo: { dir: output, size: { width: 1440, height: 900 } } });
  await context.route("**/api/**", (route) => {
    const request = route.request(), path = new URL(request.url());
    if (request.method() !== "GET") writes.push(path.pathname);
    if (path.pathname === "/api/account/session") return route.fulfill({ json: { state: "signed-in",
      account: { id: "3640570a-bc02-4e8a-a662-000000000751", email: "p3r2@example.invalid", fullName: "QA Studio" } } });
    if (path.pathname.includes("/engraving-examples/")) {
      const code = path.pathname.endsWith("fingerprint") ? "NATURAL" : "CLASSIC";
      return route.fulfill({ json: path.searchParams.get("view") === "styles"
        ? { defaultCode: code, options: [{ code, name: code }] }
        : { sampleSvg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 72"><path d="M30 40 Q120 0 160 36 T290 40" fill="none" stroke="#281e1a" stroke-width="5"/></svg>' } });
    }
    if (path.pathname === "/api/catalog/estimate") return route.fulfill({ json: { currency: "VND", estimatedTotal: 7_200_000,
      breakdown: { baseBlankPrice: 7_200_000, personalizationFee: 0, resizeFee: 0 } } });
    return route.fulfill({ status: 404, json: { error: "No fixture for this endpoint." } });
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => console.error(error.message));
  page.setDefaultTimeout(20_000);
  const picture = (name) => page.screenshot({ path: join(output, `${name}.png`), animations: "disabled" });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const toggle = async (name) => {
    const control = page.getByRole("checkbox", { name, exact: true });
    await control.focus();
    await page.keyboard.press("Space");
    await expect(control).toBeChecked();
  };
  async function openProduct(search) {
    const details = page.locator("[data-preset-product]");
    const unavailable = page.getByRole("heading", { name: "We couldn’t open this page" });
    for (let attempt = 0; attempt < 3; attempt++) {
      await page.goto(`${product}?${search}`, { waitUntil: "domcontentloaded", timeout: 100_000 });
      await expect(details.or(unavailable).first()).toBeVisible({ timeout: 30_000 });
      if (await details.isVisible()) return;
    }
    throw new Error("The published product could not be read after three attempts.");
  }
  try {
    if (process.env.P3R_DEMO_ONLY !== "1") {
      await openProduct("package=SOUNDWAVE&engravingDemo=0");
      await expect(button("Set up SoundWave")).toBeVisible({ timeout: 70_000 });
      await expect(button("Set up SoundWave")).toBeEnabled({ timeout: 40_000 });
      await button("Set up SoundWave").scrollIntoViewIfNeeded();
      await picture("commercial-configuration");
      await button("Set up SoundWave").click();
      await expect(page.getByRole("group", { name: "Ring visualization modes" })).toHaveCount(0);
      await page.getByRole("radio", { name: "Add audio now" }).check();
      await page.getByLabel("Upload audio").setInputFiles({ name: "fixture.wav", mimeType: "audio/wav", buffer: fixture });
      await expect(page.getByRole("img", { name: "Engraving preview of your recording" })).toBeVisible();
      await picture("commercial-soundwave");
      await button("Save engraving").click();
      await button("Edit SoundWave").click();
      await expect(page.getByRole("img", { name: "Engraving preview of your recording" })).toBeVisible();
      await page.getByRole("radio", { name: "Provide audio after first deposit" }).check();
      await button("Save engraving").click();
      console.log("PASS commercial SoundWave upload, local draft restoration and deferred source");
    }

    await openProduct("engravingDemo=1");
    const text = page.getByRole("checkbox", { name: "Text engraving", exact: true });
    await expect(text).toBeVisible();
    for (const name of ["Text engraving", "Fingerprint", "SoundWave"]) {
      if (!await page.getByRole("checkbox", { name, exact: true }).isChecked()) await toggle(name);
    }
    await expect(page.getByRole("heading", { name: "A memory to keep." })).toHaveCount(1);
    await text.scrollIntoViewIfNeeded();
    await picture("demo-multiple-services");
    await button("Set up Text engraving").click();
    await page.getByRole("textbox", { name: "Engraving text" }).fill("Dấu ấn của Ánh");
    await button("Modern sans").click();
    await expect(page.getByText("Dấu ấn của Ánh", { exact: true })).toBeVisible();
    await picture("demo-text");
    await button("Save engraving").click();
    await toggle("Add Digital Memory & WebAR");
    await expect(page.getByRole("button", { name: /^Design after first deposit/ })).toBeVisible();
    await picture("demo-memory-timing");
    const studioLink = page.getByRole("link", { name: "Make it truly yours" });
    await expect(studioLink).toHaveAttribute("href", /engravingDemo=1/);
    await studioLink.click();
    await expect(page).toHaveURL(/\/design\//, { timeout: 40_000 });
    const configure = page.getByRole("tab", { name: "Configure" });
    if (await configure.isVisible() && await configure.getAttribute("aria-selected") === "false") await configure.click();
    await expect(page.getByRole("checkbox", { name: "Text engraving", exact: true })).toBeChecked({ timeout: 40_000 });
    await expect(page.getByRole("checkbox", { name: "Fingerprint", exact: true })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: "SoundWave", exact: true })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: "Add Digital Memory & WebAR" })).toBeChecked();
    await picture("handoff-selection");
    assert.deepEqual(writes.filter((path) => /\/cart|\/orders/.test(path)), []);
    console.log("PASS demo three services, Text, Memory, Studio handoff and no commerce writes");
  } catch (error) {
    await picture("failure").catch(() => undefined);
    throw error;
  } finally {
    await context.close();
  }
} finally {
  await browser.close();
}
