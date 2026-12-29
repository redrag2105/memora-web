# My Rings

My Rings shows verified physical-ring identity, design preview, material, size and receipt date when present. Coverage, service actions and Digital Memory follow their own ring permissions. A verified gift can have coverage without access to the original purchase. The list and ring detail use `physicalId`, including when two rings have the same title.

The protected collection and detail URLs are `/account/rings` and `/account/rings/[physicalId]`. Previous `/account/jewelry` links redirect and retain `selected` or `#care` where applicable. Sign-in returns accept both URL forms and resolve to My Rings.

The single **View order item** link in Ring Details is derived from the authorized purchase locator and uses `/orders?order=<orderId>&ring=<ringItemId>`. Order Detail owns the order reference, status, financial records, invoices, fulfillment, and the other items in the order. My Rings keeps only the exact navigation URL. If the locator is missing or invalid, the physical-ring details stay available and the link is omitted.

## Open the local QA preview in a normal browser

With the regular development server running at `http://localhost:5176`, start the read-only preview in a second terminal from the repo root.

```powershell
npm.cmd run qa:my-rings
```

On the regular localhost My Rings page, choose **Test demo** next to **Try again**, **View orders** or **Sign in**. You can also open [My Rings QA](http://127.0.0.1:5215/account/rings) directly. Select either `QA-RING-01` or `QA-RING-02`, open its details and select **View order item**. Both use the same synthetic order while selecting different ring records. The gift `QA-RING-03` does not expose an order link.

The preview uses the same fixture as Playwright, binds to loopback and serves the actual My Rings and Orders routes on a separate origin. It never forwards API requests, write requests or browser credentials. Service, Memory and PDF downloads are outside this local preview. The Studio entry redirects to [the regular development server](http://localhost:5176/design). Use the regular development URL for the normal account experience. Stop the preview with Ctrl+C in its terminal.

## Run the mock tests

Start the application on a local origin such as `http://localhost:5176`, then run from the repo root.

```powershell
$env:MEMORA_MY_RINGS_ORIGIN = 'http://localhost:5176'
$env:MEMORA_MY_RINGS_SCREENSHOTS = 'C:/path/to/my-rings-screenshots'
npx.cmd playwright test --config tests/my-rings/playwright.config.ts
```

Omit `MEMORA_MY_RINGS_SCREENSHOTS` to skip report images. Edge is the default browser. The tests use the normal Next.js routes and intercept API reads only in each Playwright browser context. API writes and off-origin browser requests are blocked. Close the context to remove the fixtures. The tests cover same-name rings within the same completed order, back navigation, nonqualifying ownership combinations, empty versus unavailable, Retry, expired session, verified gifts, missing purchase access, account isolation, old bookmarks and profile navigation.

## Live boundary

`GET /api/account/jewelry` keeps the existing response and private, no-store handling. It still requires a verified Gateway reader for production inventory and detail. No live order, payment, handover, Memory or service request is created by this suite. The [ownership handoff](MY_JEWELRY_PHASE_01.md) records the outstanding backend contract.
