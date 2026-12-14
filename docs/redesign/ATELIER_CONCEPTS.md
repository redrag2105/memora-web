# Creative Atelier · sample prompts and handoff

The "Try a sample prompt" composer in Chapter IV reads from `components/showcase/atelier-concepts.ts`. Every prompt is written by hand for a published catalog model and describes only that model's silhouette, anchored gemstone seats and engraving surface.

The demo spends no runtime AI tokens:
- Nothing is generated.
- Visitors cannot type a prompt.
- Nothing pretends to be processing.

A prompt appears only when the live studio catalog (`/api/catalog/studio`) confirms its model, metal variant and engraving package, and every gemstone it names on an anchored, in-stock seat.

## Prompt deck (catalog as of 2026-12-14)

| Prompt | Model | Metal | Stone / engraving |
|---|---|---|---|
| Crescent Tide | BYPASS_001_SW: open sweep closing on one seat | Yellow Gold 18K | Lab-Grown Diamond |
| Kept Voice | BYPASS_001_SW | Rose Gold 18K | SoundWave |
| The Two of Us | SIGNET_003_FP: long geometric plate, two seats | Yellow Gold 18K | Lab-Grown Diamond + Blue Sapphire |
| Held Touch | SIGNET_001_FP: square face, corner seat | Yellow Gold 18K | Blue Sapphire + Fingerprint |
| Quiet Seal | SIGNET_002_FP: rounded face | Rose Gold 18K | Fingerprint |
| Pure Line | BAR_001_SW | White Gold 18K | None |
| Heartbeat | BAR_001_SW | Yellow Gold 18K | SoundWave |

Two catalog limits shape the deck:
- Standard stones are listed only on the Yellow Gold 18K variant, so every prompt with a stone uses that metal. On other metals, the Gemstone tab offers a one-tap switch to yellow gold.
- Each model shows only the engraving packages it actually supports.

## Waiting for models

These ideas from the brief have no matching model in the catalog, so they are not in the deck. Do not map them to Signet, Bar or Bypass.

| Idea | Needs |
|---|---|
| Fish-tail twist | A twisted band with a fin-shaped end |
| Crescent moon | A crescent setting |
| Climbing vine | A botanical, leaf-set band |
| Interlaced bands | Two bands woven through each other |
| Infinity | An infinity crossover band |

To add one:
1. Publish the GLB through the catalog with its template, variants, engraving anchor and gemstone anchors.
2. Add the template to `atelierForms` in `atelier-materials.ts`.
3. Add one entry to `atelierConcepts`.

Label a prompt "AI-generated" only if its model really came from generation, and record that provenance here.

## Ring Studio handoff contract

"Design your ring" opens `/design/{templateId}?variant={variantId}`. Studio accepts only `variant`, `material` and `collection`, so the model and metal carry over, but the gemstone, engraving package and concept do not. The handoff line under the button says so, rather than dropping them silently.

To carry everything over, Studio needs:
- `stones`: repeated `{slotNumber}:{optionId}`, validated against the variant's anchored, in-stock options.
- `package`: `NONE`, `FINGERPRINT` or `SOUNDWAVE`, validated against the template's packages and engraving anchor.
- `concept`: optional, for analytics only.

Studio already stores this state in its draft, so the work is to parse and validate the parameters and seed the initial draft.
