# My Designs Concept D

Baseline `dev` at `b165bd584cd37c0cd14731df3de54ffb1abb5e4b`. Visual reference is the supplied `MEMORA_Creative_Workspace_Concept_D_Interactive_FIXED.html` opened in Concept D mode. Its SHA-256 is `a1a88c3a10794fdeaf44503649af882740c02993a5f563115019aafe8fd20e7d`. The hash in the TXT refers to the earlier filename.

## Implementation by phase

| Phase | Result |
| --- | --- |
| 01 · Source and authority | Reused owner-scoped drafts, exact device identities, existing Studio destinations, mutation gates and history state. Only saved/recovered drafts and explicit current Review options have live presentation evidence. |
| 02 · Library | Review options appears in Needs your attention only for eligible current work. Show two by default, expand without duplicating items, and page eight normal designs independently. Exact attention deep links can expand the group. |
| 03 · Workspace | Retained desktop split, mobile single-pane navigation, one primary action and compact unavailable-preview state. Catalog search uses cached exact variants and known fields without fetching the whole library. |
| 04 · Theatre | Shared stage, metadata, disclosures and CTA in a Radix dialog. Reel takes a stable snapshot of ready previews already on the visible page. It stores exact keys, validates each against the current page and removes references when their thumbnail unmounts. |
| 05 · Interaction | Intentional search, scope, filter, sort or paging clears the selection. Studio return uses the same history and restores the last valid preview without reopening Theatre. |
| 06 · Verification | Browser, typed source, production build and contract coverage below. No production mutation was submitted. |

## Authority

- Presentation for a saved local draft comes from `readDeviceDesignLibrary` and `deviceDesignPresentation`. Studio actions retain the existing owned draft key and workspace route.
- `VerifiedDesignOrder` describes an authorized association between owner, design, exact configuration revision, order and ring. The library has no live association reader. Ordered Designs can link to `/orders` but cannot report a verified empty order collection or synthesize order history.
- Quotation, accepted quote checkout, archive and payment status require the corresponding authoritative evidence and authorization. The HTML sample scenarios supply no runtime state.
- No Cart, Orders, Studio Review, Checkout, navbar, footer or global default source changes. The only production modules changed are My Designs, the Theatre and the library-results helper.

## Acceptance

| Area | Status | Evidence |
| --- | --- | --- |
| Attention, pagination, query and deep links | PASS | Exact attention deep link to the third entry, 2/3 entry toggle, eight normal items per page, reset from page two, Vietnamese accent folding and no duplicates. Helper test covers zero, one, two, three and all-attention sets. |
| Preview and Theatre | PASS for exercised cases | One- and two-frame reels driven by GLBs rendered through the real renderer. Previous/next, Home/End, shared Studio CTA, Back, Escape and returned focus exercised with isolated data. Missing images remain a separate compact rail state. |
| Screens and art direction | PARTIAL | Actual and HTML screenshots at 1920×1080, 1366×768 and 390×844 under `.git/concept-d-qa/`. Also exercised 2560×1440, 1440×900, 1280×720, the 1160/1159 boundary, 1024×768, 768×1024, 680×820, 360×800, 320×700 and 683×384. Shell and data differ from the prototype. Dark mode checked on phone and short landscape. |
| Native browser zoom | PASS for library and contextual preview | Chromium tab zoom set to 200% at 1366×768. Verified a 683×384 CSS viewport, device pixel ratio 2 and no horizontal overflow in either state. |
| Domain and regression | PASS for focused suites | 21 Node tests across design library, Cart selection and storefront navigation. 20 Playwright tests across Concept D and Orders reel. |
| Live quotes, payments, archive and linked order Stage | BLOCKED | No authorized production evidence for these Concept D samples. Existing source guards and destination links remain in place. |
| Complete slow-network, CPU throttle and live Cart/Checkout walkthrough | NOT RUN | Fixture-based checks cover principal interactions and reduced motion. Remaining release checks are not represented as passes. |

Playwright API interception, local storage and model fixtures are isolated to `tests/my-designs-concept-d.spec.ts` and local QA. The production application uses the same catalog and authorized model readers as before.

### Detailed verification scope

| Brief item | Result and evidence |
| --- | --- |
| 01 · Account access | PASS with isolated sessions for verification failure, retry, account switch and sign-out. |
| 02 · Empty states | Browser spec covers owner with no drafts and unavailable ordered associations with the real Orders destination. Verified empty and partially linked orders require the association contract. |
| 03 · Counts | Helper exercises empty and all-attention groups. Browser exercises the 2-of-3 attention fold, deduplication and two normal-results pages. |
| 04 · Search and filter | Browser exercises unaccented Vietnamese input against an accented name across pages. Native IME and every filter permutation were not run. |
| 05 · Page and deep links | Browser exercises search after page two and exact attention deep link beyond the two visible entries. |
| 06 · Row input | Shared row keeps independent preview, CTA and menu targets. Full hover, touch and keyboard permutations were not run. |
| 07 · Preview and return | Desktop rail, mobile detail/back, and return from the real Studio route were exercised. Resize during motion and browser Forward were not run. |
| 08 · Frame states | Two real GLB fixtures and unavailable frames were exercised. Deliberate network/image failure and a long-name matrix were not run. |
| 09 · Theatre reel | Browser exercises one and two frames, Next, Home/End, Escape and focus return. Multi-frame overflow beyond two and backdrop click were not run. |
| 10 · Theatre destination | Exact shared Studio link verified in the spec. Local browser navigation and Back restored the selected rail with Theatre closed. |
| 11 · Draft mutations | Ownership and conflict guards retained and domain tests exercised. Full browser rename/duplicate/delete and conflict workflows were not run. |
| 12 · Commercial authority | Quotation, checkout, payment, archive and per-revision order links are blocked for the Concept D prototype states without verified evidence. |
| 13 · Orders | Existing Orders reel suite provides browser regression coverage. |
| 14 · Cart and neighbors | Existing Cart selection and navigation helper suites exercised. Full browser Cart, Checkout, Collection and Profile walkthrough was not run. |
| 15 · Accessibility and themes | Theatre focus restoration, reduced motion, mobile dark, desktop light and native 200% zoom were exercised. Complete contrast measurements and portal state permutations were not run. |
| 16 · Performance | Responsive snapshots through 320px and 200% zoom showed no page-level horizontal overflow in the exercised states. CPU/network throttling and a 100-record browser run were not run. |
| 17–19 · Source checks | Focused suites and source checks are listed below. Diff scope excludes shared defaults and runtime demo data. |

### Visual evidence

- `.git/concept-d-qa/reference-{overview,workspace,theatre}-{1920,1366,390}.png` contains the approved HTML in Concept D mode. `.git/concept-d-qa/actual-*.png` contains the real Next.js route with isolated test data.
- `.git/my-designs-qa/after-{list,detail}-{1920,1366,390}-light.png` contains the previous interaction handoff captures. Those use a different set of designs, so they provide layout history only. A fresh before capture with the exact final fixture was not run.
- Theatre uses the Orders visual language through shared typography, customer buttons and the existing order filter primitive. My Designs keeps its own design-based reel and explicit selection. It uses the existing renderer's static frames for the dialog and preserves the storefront shell.

### Verification commands

```powershell
node --experimental-strip-types --test lib/design-library.test.mjs lib/cart-selection.test.mjs lib/storefront-navigation.test.mjs
npx.cmd playwright test tests/my-designs-concept-d.spec.ts tests/orders-reel.spec.ts --workers=1 --reporter=line --output=.git/concept-d-final-results
npx.cmd eslint components/account/my-designs.tsx components/account/design-theatre.tsx lib/catalog/design-library-results.ts lib/design-library.test.mjs tests/my-designs-concept-d.spec.ts
npx.cmd tsc --noEmit
npm.cmd run build -- --webpack
git diff --check
```

Browser runs target the local development server. Scoped ESLint, TypeScript, the Webpack production build and `git diff --check` passed. A local `next start` attempt was blocked by the production HTTPS requirement for `MEMORA_ACCOUNT_ORIGIN`, so production runtime remains unverified.
