import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { cp, mkdir, mkdtemp, symlink, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join, resolve } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { chromium } from "@playwright/test";

const root = process.cwd();
const output = resolve(process.argv[3] ?? "coverage/renaissance/collection/fixtures");
const port = Number(process.argv[2] ?? 5192);
await mkdir(output, { recursive: true });
const application = await mkdtemp(join(output, "app-"));
const files = ["app", "components", "constants", "lib", "schemas", "server", "types", "public", "proxy.ts",
  "instrumentation.ts", "instrumentation.node.ts",
  "next.config.ts", "package.json", "postcss.config.mjs", "tsconfig.json"];
for (const file of files) {
  await cp(join(root, file), join(application, file), { recursive: true }).catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
}
await symlink(join(root, "node_modules"), join(application, "node_modules"), "junction");

const ids = {
  material: "10000000-0000-4000-8000-000000000001",
  rings: ["20000000-0000-4000-8000-000000000001", "20000000-0000-4000-8000-000000000002"],
  variants: ["30000000-0000-4000-8000-000000000001", "30000000-0000-4000-8000-000000000002"],
};
const rings = [
  { id: ids.rings[0], templateCode: "BAR_001_SW", name: "Fixture ring with an intentionally long name for narrow-screen wrapping", status: "ACTIVE", description: "" },
  { id: ids.rings[1], templateCode: "BYPASS_001_SW", name: "Fixture bypass ring", status: "ACTIVE", description: "" },
];
const members = rings.map(({ id, templateCode }, index) => ({
  templateId: id, templateCode, variantIds: [ids.variants[index]],
}));

let mode = "one";
let calls = [];
const gateway = createServer(async (request, response) => {
  const path = new URL(request.url, "http://127.0.0.1").pathname.replace(/^\/api\/v1/, "");
  calls.push(path);
  if ((mode === "slow" && path === "/catalog/collections") || (mode === "unavailable" && path === "/catalog/collections")) {
    await pause(1200);
  }
  const send = (data, status = 200) => response.writeHead(status, {
    "Content-Type": "application/json", "Cache-Control": "no-store",
  }).end(JSON.stringify({ statusCode: status, data }));
  if (request.method !== "GET") return send({}, 405);
  if (mode === "unavailable") return send({}, 503);
  if (path === "/catalog/collections") return send([{ code: "AURELIA" }]);
  if (path === "/catalog/collections/AURELIA") {
    return send({ code: "AURELIA", templates: mode === "empty" ? [] : mode === "one" ? members.slice(0, 1) : members });
  }
  if (path === "/catalog/templates") return send(rings);
  if (path === "/catalog/materials") return send([
    { id: ids.material, name: "Fixture 18K Yellow Gold", materialCode: "YG18K", status: "ACTIVE" },
  ]);
  const position = ids.rings.findIndex((ringId) => path === `/catalog/templates/${ringId}/variants`);
  if (position !== -1) {
    if (mode === "partial" && position === 1) return send({}, 503);
    return send([{ id: ids.variants[position], ringTemplateId: ids.rings[position], materialId: ids.material, status: "ACTIVE" }]);
  }
  return send({}, 404);
});
gateway.listen(0, "127.0.0.1");
await once(gateway, "listening");

const base = `http://localhost:${port}`;
const app = spawn(process.execPath, [join(root, "node_modules/next/dist/bin/next"), "dev", application,
  "--webpack", "--hostname", "localhost", "--port", String(port)], {
  cwd: application,
  env: { ...process.env, MEMORA_PUBLIC_API_BASE_URL: `http://127.0.0.1:${gateway.address().port}/api/v1`,
    NEXT_TELEMETRY_DISABLED: "1" },
  windowsHide: true,
});
let serverLog = "";
app.stdout.on("data", (chunk) => { serverLog += chunk; });
app.stderr.on("data", (chunk) => { serverLog += chunk; });
const results = [];
let browser;
try {
  for (let attempt = 0; !serverLog.includes("Ready in"); attempt++) {
    assert(attempt < 120 && app.exitCode === null, "Isolated application could not start");
    await pause(250);
  }
  browser = await chromium.launch({ channel: process.env.RENAISSANCE_BROWSER || "chrome" });
  const warmup = await browser.newPage();
  try {
    for (const path of ["/collection/aurelia", "/collection"]) {
      const response = await warmup.goto(base + path, { waitUntil: "domcontentloaded", timeout: 240_000 });
      assert.equal(response?.status(), 200, "Fixture app warmup");
    }
  } finally {
    await warmup.close();
  }
  for (const scenario of ["one", "two", "empty", "partial", "unavailable", "slow"]) {
    mode = scenario;
    calls = [];
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1,
      reducedMotion: "reduce", extraHTTPHeaders: { "Cache-Control": "no-cache" } });
    const result = { scenario, passed: false };
    results.push(result);
    try {
      await page.goto(base + "/collection/aurelia", { waitUntil: "commit", timeout: 120_000 });
      if (scenario === "slow") {
        await page.locator("[data-loading-region=collection-pieces]").first().waitFor();
        await page.screenshot({ path: join(output, "salon-loading.png"), style: "nextjs-portal{display:none}" });
      }
      const state = scenario === "partial" || scenario === "empty" || scenario === "unavailable" ? scenario : "ready";
      await page.locator(`[data-design-state=${state}]`).waitFor({ timeout: 25_000 });
      const expectedCount = { one: 1, two: 2, empty: 0, partial: 1, unavailable: 0, slow: 2 }[scenario];
      assert.equal(await page.locator("#pieces li a").count(), expectedCount);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      if (scenario === "one") await page.getByText("Image unavailable").waitFor();
      await page.screenshot({ path: join(output, `salon-${scenario}.png`), fullPage: true, style: "nextjs-portal{display:none}" });
      if (scenario === "unavailable") {
        await page.goto(base + "/collection", { waitUntil: "commit", timeout: 60_000 });
        await page.locator("[data-cabinet-state=unavailable]").waitFor();
        assert.equal(await page.locator("[data-collection-cabinet] li[data-chapter]").count(), 0);
        await page.screenshot({ path: join(output, "cabinet-unavailable.png"), style: "nextjs-portal{display:none}" });
        mode = "two";
        await page.getByRole("button", { name: "Try again" }).click();
        await page.locator("[data-cabinet-state=ready]").waitFor();
        assert.equal(await page.locator("[data-collection-cabinet] li[data-chapter]").count(), 1);
        await page.screenshot({ path: join(output, "cabinet-recovered.png"), style: "nextjs-portal{display:none}" });
      }
      result.count = expectedCount;
      result.passed = true;
    } catch (error) {
      result.error = error.message;
      process.exitCode = 1;
      await page.screenshot({ path: join(output, `failure-${scenario}.png`) }).catch(() => undefined);
    } finally {
      result.catalogReads = calls;
      console.log(scenario, result.passed ? "passed" : result.error);
      await page.close();
    }
  }
} finally {
  await browser?.close();
  app.kill();
  gateway.close();
  await Promise.all([
    writeFile(join(output, "fixtures.json"), JSON.stringify(results, null, 2)),
    writeFile(join(output, "fixture-server.txt"), serverLog),
  ]);
}
