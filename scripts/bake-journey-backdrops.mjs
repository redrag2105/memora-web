// Rasterize the static light and soft-focus fabric once. The live journey
// still controls their independent travel and opacity in both directions.
import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const cdp = await page.context().newCDPSession(page);
  await page.route("http://localhost/**", route => {
    if (route.request().url().endsWith("/cloth.webp")) {
      return route.fulfill({ path: "public/showcase/anthology/ocean-swell-soft.webp", contentType: "image/webp" });
    }
    return route.fulfill({ contentType: "text/html", body: `<!doctype html><style>
      body { height:100vh; margin:0; overflow:hidden }
      .sky { background: radial-gradient(ellipse at 56% 47%, #fffcf4 14%, #f4eee4 64%, #e7dbcb) }
      .veil { background: radial-gradient(ellipse at 50% 50%, #f7fbf9, #e2edf2 58%, #acc7d6) }
      .satin { background:
        radial-gradient(ellipse at 49% 46%, #fff9e9 3%, #eff5f2 24%, transparent 67%),
        linear-gradient(138deg, #92b7ca, #e5f1f3 42%, #a4c6d8 78%, #54839e) }
      .satin::before, .satin::after {
        content:""; position:absolute; width:90%; height:53%;
        background:url(/cloth.webp) center/100% 100% no-repeat;
        filter:blur(var(--blur)); opacity:.36;
      }
      .satin::before { left:-38%; top:-16%; transform:rotate(-34deg) }
      .satin::after { right:-37%; bottom:-14%; transform:rotate(146deg) }
    </style><body></body>` });
  });
  await page.goto("http://localhost/");
  for (const name of ["sky", "veil", "satin", "satin-portrait"]) {
    const portrait = name === "satin-portrait";
    await page.setViewportSize(portrait ? { width: 464, height: 896 } : { width: 1344, height: 675 });
    await page.evaluate(async ({ name, portrait }) => {
      const cloth = new Image();
      cloth.src = "/cloth.webp";
      await cloth.decode();
      document.body.style.setProperty("--blur", portrait ? "5px" : "3.125px");
      document.body.className = name.split("-")[0];
    }, { name, portrait });
    const { data } = await cdp.send("Page.captureScreenshot", { format: "webp", quality: 96 });
    await writeFile("public/showcase/assembly/" + name + ".webp", Buffer.from(data, "base64"));
  }
} finally {
  await browser.close();
}
