# BioRing Web Prototype

This Next.js app is a mock-first prototype for the business flows documented in
[`docs/new-flows`](./docs/new-flows). It does not require `bioring-be` for the
catalog, MF-01 Design Draft, guided-selling chat, or demo order tracking.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:5175/demo](http://localhost:5175/demo) for the prototype
control room.

## Implemented prototype boundary

- Local deterministic catalog and product detail pages.
- MF-01 Design Draft with one or two Ring Items.
- Exactly one Fingerprint or Soundwave package per Ring Item.
- Shared/separate Source Plan when two Ring Items use the same package.
- Estimated Draft price and local save/resume via `localStorage`.
- MF-01 → MF-02 handoff with a Provisional Quote, mock 30% Deposit, and
  package/source-plan-aware collection checklist.
- Deterministic guided-selling chat with no network request.
- Mock lifecycle orders: `BR-DEMO`, `BR-LOCKED`, and `BR-HANDOVER`.

The remainder of MF-02 and the operational MF-03–MF-06 workspaces are
intentionally represented only by lifecycle scenarios for now.

## Data boundaries

- Catalog fixtures: `lib/prototype/catalog.ts`
- Design Draft domain and persistence: `lib/prototype/design-draft.ts`
- Mock order lookup: `lib/orders/lookup.ts`
- Mock guided-selling responses: `lib/ai/chat-api.ts`

The async catalog and Draft functions are retained as repository-like
boundaries so real API adapters can replace the mock implementations later.
