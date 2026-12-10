import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, type BrowserContextOptions, type Page } from "@playwright/test";

export const baseURL = process.env.REPORT6_BASE_URL || "http://localhost:5176";
const repoRoot = fs.realpathSync(execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim());
export const artifactRoot = outsideRepo(process.env.REPORT6_ARTIFACT_ROOT || path.join(os.tmpdir(), "memora-report6", "customer-web"));
export const desktop = {
  viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce",
} satisfies BrowserContextOptions;
export const mobile = { ...desktop, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
export const launchOptions = { args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] };

export function outsideRepo(destination: string) {
  const resolved = path.resolve(destination);
  let ancestor = resolved;
  while (!fs.existsSync(ancestor)) ancestor = path.dirname(ancestor);
  const canonical = path.resolve(fs.realpathSync(ancestor), path.relative(ancestor, resolved));
  const relative = path.relative(repoRoot, canonical);
  if (!relative || (!path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(`..${path.sep}`))) {
    throw new Error("Report 6 artifacts and browser profiles must be outside the source tree.");
  }
  return canonical;
}

const rows = [
  ["6.3", "Customer Website – Registration and Sign-in", "6.03a-Website-Sign-In", "/profile", "Signed-out My Memora sign-in form", "Customer"],
  ["6.3", "Customer Website – Registration and Sign-in", "6.03b-Website-Registration", "/profile", "Registration opened from sign-in", "Customer"],
  ["6.5", "Customer Website – Collection and Ring Details", "6.05a-Collection", "/collection/[id]", "Published collection reached from Collection", "Guest"],
  ["6.5", "Customer Website – Collection and Ring Details", "6.05b-Ring-Details", "/collection/[id]/[productId]", "Published ring with rendered 3D model", "Guest"],
  ["6.7", "Customer Website – 3D Ring Studio", "6.07-Website-3D-Studio", "/design/[productId]", "Compatible material, size and NONE package with verified estimate", "Guest"],
  ["6.9", "Customer Website – Shopping Cart and Design Code", "6.09a-Website-Cart", "/cart", "Saved QA draft and visible thumbnail", "Customer"],
  ["6.9", "Customer Website – Shopping Cart and Design Code", "6.09b-Design-Code", "/cart", "Disposable Design Code ticket for the QA draft", "Customer"],
  ["6.11", "Customer Website – Checkout and Guest Email Verification", "6.11a-Guest-Checkout", "/checkout", "Guest NONE review with contact, fulfillment and priced ring", "Guest"],
  ["6.11", "Customer Website – Checkout and Guest Email Verification", "6.11b-Guest-Email-Verification", "/checkout", "Guest verification form reached through real QA email challenge", "Guest"],
  ["6.20", "Customer Website – Order Details and Activity", "6.20a-Website-Orders", "/order-status", "Owner's order gallery with QA order", "Customer"],
  ["6.20", "Customer Website – Order Details and Activity", "6.20b-Order-Activity", "/order-status?order=<QA order>", "Recorded activity for the selected QA order", "Customer"],
  ["6.25", "Customer Website – Memory PIN and Invitation", "6.25a-Memory-PIN", "/account/memory", "Eligible QA Memory card PIN form with empty input", "Customer"],
  ["6.25", "Customer Website – Memory PIN and Invitation", "6.25b-Memory-Invitation", "/account/memory", "QA Memory share form with no exposed invitation token", "Customer"],
  ["6.26", "Recipient – Digital Memory Access", "6.26-Recipient-Memory-Access", "/memory/invitation", "Invitation accepted in separate mobile browser and authorized content displayed", "Recipient"],
  ["6.28", "Customer Website – Claim Details and Status", "6.28-Website-Claim-Details", "/account/claims", "Owned QA claim for a delivered ring and recorded details", "Customer"],
] as const;

export type Shot = (typeof rows)[number][2];
type Result = {
  data_source: "LIVE_TEST" | "NONE";
  status: "CAPTURED" | "BLOCKED" | "FAILED";
  reason: string | null;
  relative_path: string | null;
  width: number | null;
  height: number | null;
  sha256: string | null;
  captured_at: string | null;
};

const git = (...args: string[]) => execFileSync("git", args, { cwd: repoRoot, encoding: "utf8" }).trim();
const sourceRevision = { repository: "redrag2105/memora-web", branch: git("branch", "--show-current"), commit: git("rev-parse", "HEAD") };

const manifestPath = path.join(artifactRoot, "capture-manifest.json");
const empty = {
  data_source: "NONE", relative_path: null, width: null, height: null, sha256: null, captured_at: null,
} as const;

function manifest() {
  const source = { ...sourceRevision, viewport: desktop.viewport, device_scale_factor: 1, color_scheme: "light" };
  const existing = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
    commit: string; branch: string; screenshots: Array<Result & { filename: string; commit: string; branch: string }>;
  } : null;
  if (existing && (existing.commit !== source.commit || existing.branch !== source.branch)) {
    throw new Error("Resume the original checkout or choose a new artifact root for this source revision.");
  }
  return {
    ...source,
    screenshots: rows.map(([figure, caption, shot, route_or_screen, scenario, role]) => {
      const filename = `Figure-${shot}.png`;
      const result: Result = existing?.screenshots.find((row) => row.filename === filename) ||
        { ...empty, status: "FAILED", reason: "Capture case has not run yet." };
      return { ...result, repository: source.repository, branch: source.branch, commit: source.commit,
        figure, caption, filename, role, route_or_screen, scenario };
    }),
  };
}

function updateManifest(shot: Shot, result: Result) {
  const current = manifest();
  const row = current.screenshots.find((item) => item.filename === `Figure-${shot}.png`);
  if (!row) throw new Error("Unknown Report 6 screenshot.");
  Object.assign(row, result);
  fs.mkdirSync(artifactRoot, { recursive: true });
  fs.writeFileSync(`${manifestPath}.tmp`, `${JSON.stringify(current, null, 2)}\n`);
  fs.renameSync(`${manifestPath}.tmp`, manifestPath);
}

export class Blocked extends Error {}

export function pending(shot: Shot) {
  return manifest().screenshots.find((row) => row.filename === `Figure-${shot}.png`)?.status !== "CAPTURED";
}

export function recordFailure(shot: Shot, error: unknown, checkpoint: string) {
  if (!pending(shot)) return;
  const blocked = error instanceof Blocked;
  updateManifest(shot, { ...empty, status: blocked ? "BLOCKED" : "FAILED", reason: blocked ? error.message : `Automation could not verify ${checkpoint}.` });
}

export async function ready(page: Page) {
  // Dismiss the development indicator through its normal preference menu when present.
  const devTools = page.getByRole("button", { name: "Open Next.js Dev Tools" });
  if (await devTools.isVisible()) {
    await devTools.click();
    const hide = page.getByRole("menuitem", { name: /hide.*indicator/i });
    if (await hide.isVisible()) await hide.click();
    else await page.keyboard.press("Escape");
  }
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect.poll(() => page.locator("img").evaluateAll((images) => images.every((node) => {
    const img = node as HTMLImageElement;
    const bounds = img.getBoundingClientRect();
    const style = getComputedStyle(img);
    const inFrame = bounds.width > 8 && bounds.height > 8 && bounds.top < innerHeight && bounds.bottom > 0 &&
      bounds.left < innerWidth && bounds.right > 0 && style.visibility === "visible" && Number(style.opacity) > 0;
    return !inFrame || (img.complete && img.naturalWidth > 0);
  }))).toBe(true);
}

export async function capture(page: Page, shot: Shot) {
  if (!pending(shot)) return;
  await ready(page);
  const filename = `Figure-${shot}.png`;
  const directory = path.join(artifactRoot, "review");
  fs.mkdirSync(directory, { recursive: true });
  const png = await page.screenshot({ path: path.join(directory, filename), animations: "disabled" });
  const viewport = page.viewportSize();
  if (!viewport || png.readUInt32BE(16) !== viewport.width || png.readUInt32BE(20) !== viewport.height) {
    throw new Error("Unexpected screenshot dimensions.");
  }
  fs.writeFileSync(path.join(directory, `${filename}.json`), JSON.stringify({
    filename, branch: sourceRevision.branch, commit: sourceRevision.commit,
    width: viewport.width, height: viewport.height,
    sha256: createHash("sha256").update(png).digest("hex"), captured_at: new Date().toISOString(),
  }));
  updateManifest(shot, { ...empty, status: "FAILED", reason: "PNG candidate awaits visual review and promotion." });
}
