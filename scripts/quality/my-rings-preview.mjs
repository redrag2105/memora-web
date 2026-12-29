import { createServer, request as httpRequest } from "node:http";
import { myRingsQaHref } from "../../lib/my-rings-location.ts";
import { readMyRingsFixture } from "./my-rings-fixture.ts";

if (process.env.NODE_ENV === "production") {
  throw new Error("My Rings QA only runs outside production.");
}

const preview = new URL(myRingsQaHref);
const app = new URL("http://localhost:5176");
const ringPath = /^\/account\/(?:rings|jewelry)(?:\/[\da-f-]{36})?$/i;
const assets = /^\/(?:showcase|image|models|fonts)\//;
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
  "X-Memora-QA": "my-rings",
  "Content-Security-Policy": "connect-src 'self' data: blob:; form-action 'self'; object-src 'none'; base-uri 'self'",
};

function isLocalImage(url) {
  const source = url.searchParams.get("url");
  if (!source?.startsWith("/") || source.startsWith("//")) return false;
  const image = new URL(source, preview);
  return image.origin === preview.origin && assets.test(image.pathname);
}

function reply(request, response, status, body, type = "application/json; charset=utf-8") {
  response.writeHead(status, { ...headers, "Content-Type": type });
  response.end(request.method === "HEAD" ? undefined : type.startsWith("application/json") ? JSON.stringify(body) : body);
}

function forwardPage(request, response, url) {
  // RSC/navigation headers are needed by Next's App Router. Identity stays on the regular origin.
  const forwarded = {};
  for (const name of ["accept", "accept-language", "rsc", "next-router-state-tree", "next-router-prefetch",
    "next-router-segment-prefetch", "next-url", "x-nextjs-data"]) {
    if (request.headers[name] !== undefined) forwarded[name] = request.headers[name];
  }
  const upstream = httpRequest(new URL(url.pathname + url.search, app), { method: request.method, headers: forwarded }, result => {
    const incoming = { ...result.headers, ...headers };
    delete incoming["set-cookie"];
    if (result.headers.location) {
      const location = new URL(result.headers.location, app);
      if (location.origin !== app.origin) {
        result.resume();
        reply(request, response, 502, { error: "The QA preview cannot follow an external redirect." });
        return;
      }
      incoming.location = location.pathname + location.search + location.hash;
    }
    // Use the same casing as Node's upstream headers so the preview always controls caching.
    delete incoming["cache-control"];
    response.writeHead(result.statusCode ?? 502, incoming);
    result.pipe(response);
  });
  upstream.setTimeout(90_000, () => upstream.destroy());
  upstream.on("error", () => {
    if (response.headersSent) response.destroy();
    else reply(request, response, 502, { error: "Start memora-web with npm.cmd run dev on localhost:5176, then reload this QA page." });
  });
  response.on("close", () => upstream.destroy());
  upstream.end();
}

const server = createServer((request, response) => {
  if (request.headers.host !== preview.host) {
    reply(request, response, 421, { error: "Use the local QA address printed in the terminal." });
    return;
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    reply(request, response, 405, { error: "My Rings QA is read-only." });
    return;
  }
  const url = URL.parse(request.url ?? "/", preview);
  if (!url || url.origin !== preview.origin) {
    reply(request, response, 400, { error: "Invalid QA URL." });
    return;
  }
  if (url.pathname === "/") {
    reply(request, response, 200, '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>My Rings QA · Memora</title><main><h1>My Rings QA</h1><p>Local, read-only preview with synthetic rings and orders.</p><a href="/account/rings">Open My Rings</a></main></html>', "text/html; charset=utf-8");
    return;
  }
  if (url.pathname.startsWith("/api/")) {
    const { status, body } = readMyRingsFixture(url);
    reply(request, response, status, body);
    return;
  }
  const appPage = ringPath.test(url.pathname) || url.pathname === "/orders";
  const appAsset = assets.test(url.pathname) || url.pathname.startsWith("/_next/static/") ||
    url.pathname === "/favicon.ico" || (url.pathname === "/_next/image" && isLocalImage(url));
  if (appPage || appAsset) {
    forwardPage(request, response, url);
    return;
  }
  if (url.pathname === "/design") {
    response.writeHead(307, { ...headers, Location: new URL("/design", app).href });
    response.end();
    return;
  }
  reply(request, response, 404, { error: "This local preview covers My Rings and Order Detail." });
});

server.listen(Number(preview.port), preview.hostname, () => {
  console.log("My Rings QA: " + preview.origin + "/account/rings");
  console.log("Read-only fixtures. Run memora-web on " + app.origin + " in another terminal.");
});
