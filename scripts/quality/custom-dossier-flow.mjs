import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const base = process.env.MEMORA_STUDIO_QA_URL ?? "http://localhost:5176";
const output = "coverage/mnk-p5-dossier";
const report = { cases: [], errors: [] };
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.MEMORA_STUDIO_QA_BROWSER ?? "msedge",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const sizes = [[320, 700], [390, 844], [768, 900], [1366, 768], [1440, 900], [1920, 1080]];
const scenarios = [...sizes.map(([width, height]) => [width, height, "no-preference"]), [320, 700, "reduce"]];
try {
  for (const [width, height, reducedMotion] of scenarios) {
    const fromPreset = width < 700;
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 700, reducedMotion,
      ...(width === 390 || width === 1440 ? { recordVideo: { dir: output, size: { width: 1000, height: 650 } } } : {}) });
    await context.route("**/api/**", (route) => route.fulfill({ status: 403 }));
    const page = await context.newPage();
    const result = { width, height, reducedMotion, origin: fromPreset ? "FROM_PRESET" : "CREATE_FROM_SCRATCH", screenshots: [] };
    report.cases.push(result);
    const action = (name) => page.getByRole("button", { name, exact: true });
    page.on("pageerror", (error) => report.errors.push(error.message));
    const capture = async (name) => {
      const path = `${output}/${name}-${width}${reducedMotion === "reduce" ? "-reduced" : ""}.png`;
      await page.screenshot({ path, fullPage: name === "quotation" || name === "checkout" });
      result.screenshots.push(path);
    };
    try {
      await page.goto(base + "/qa/custom-dossier", { waitUntil: "domcontentloaded", timeout: 120_000 });
      await expect(page.getByRole("heading", { name: "Your Design Dossier." })).toBeVisible({ timeout: 35_000 });
      const canvas = page.locator("canvas").first();
      await expect(canvas).toBeVisible({ timeout: 35_000 });
      await canvas.evaluate((element) => { window.dossierCanvas = element; });
      if (fromPreset) {
        await action("Customize from preset").click();
        await expect(action("Request a quotation")).toBeDisabled();
        await page.getByRole("checkbox", { name: "Create a Custom request from the published design." }).check();
      }
      await action("Request a quotation").click();
      await expect(page.getByRole("heading", { name: "Your design is with us." })).toBeVisible();
      if (width === 390) {
        await action("Simulate changes required").click();
        await action("Refine my design").click();
        await action("18K white gold").click();
        await action("Submit revised fixture design").click();
        await expect(page.getByText("Earlier request revisions")).toBeVisible();
      }
      await action("Simulate feasibility").click();
      await expect(page.getByText(fromPreset ? "Existing stock recommended" : "New blank recommended")).toBeVisible();
      await action("Simulate quotation issue").click();
      if (width === 390) await expect(page.getByText("18K white gold", { exact: true })).toHaveCount(2);
      if (width === 1440) {
        await action("Simulate expiry").click();
        await expect(action("Accept quotation")).toHaveCount(0);
        await action("Request updated quotation").click();
        await expect(page.getByRole("heading", { name: "Quotation v2" })).toBeVisible();
      }
      await expect.poll(() => canvas.evaluate((element) => element === window.dossierCanvas)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      if (width === 1440 || width === 390) await capture("quotation");
      await action("Accept quotation").click();
      await action("Continue to direct checkout").click();
      await expect(page).toHaveURL(/\/qa\/custom-dossier$/);
      await expect(action("Review & Pay")).toBeDisabled();
      await action("Send test code").click();
      await page.getByRole("textbox", { name: "Verification code" }).fill("000000");
      await action("Verify code").click();
      await expect(action("Review & Pay")).toBeDisabled();
      await page.getByRole("textbox", { name: "Verification code" }).fill("123456");
      await action("Verify code").click();
      await expect(page.getByText("Phone verified for preview")).toBeVisible();
      if (fromPreset) await action("Home delivery").click();
      await action("Review & Pay").click();
      if (width === 1440 || width === 390) await capture("checkout");
      await action("Place simulated order").click();
      await action("Simulate pending").click();
      await expect(page.getByText("Payment status · pending")).toBeVisible();
      await action("Simulate cancellation").click();
      await expect(page.getByText("Payment status · cancelled")).toBeVisible();
      await action("Simulate delayed receipt").click();
      await expect(page.getByText("Payment status · unknown")).toBeVisible();
      await action("Simulate matching receipt").click();
      await expect(page.getByText("Demo · Simulated payment")).toBeVisible();
      await expect(page.getByText("This preview created no order or payment.")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      if (width === 1440 || width === 390) await capture("complete");
      result.passed = true;
    } catch (error) {
      result.error = error.stack;
      console.error(width, error.message);
      await capture("failure").catch(() => {});
      process.exitCode = 1;
    } finally {
      await context.close();
      result.video = await page.video()?.path();
    }
  }
  if (report.errors.length) process.exitCode = 1;
} finally {
  await browser.close();
  await writeFile(`${output}/results.json`, JSON.stringify(report, null, 2));
}
