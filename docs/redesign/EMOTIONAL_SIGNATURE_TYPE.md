# Emotional Signature Typography

## Typography roles

The root layout supplies Cormorant Garamond through `next/font/google` and the local Lato files through `next/font/local`. Tailwind v4 exposes those as `font-serif` and `font-sans`. The Luminous layer separately self-hosts Manrope for reading and Newsreader Medium Italic for editorial emphasis, with Latin and Vietnamese subsets. The Living Pavilion ruler uses Cormorant Garamond and its composer uses the Luminous reading face.

The new role follows the Luminous self-hosted path. `app/luminous-tokens.css` owns the single local face and `--font-brand-signature`. The Tailwind v4 `font-signature` utility in `app/globals.css` selects Regular 400, normal spacing and no font synthesis. The current editorial serif is the fallback.

- **Home Hero** uses the script for the existing “Made tangible.” line. The line gets room for the font’s swashes inside the current GSAP clip. The adjacent headline, description and links keep their existing roles.
- **Digital Memory** uses the script for “of forever.” in the heading that frames both the sealed and revealed states. The artwork, recipient content and controls use their existing typography.
- **Studio** has no suitable separate emotional phrase in the current entry. The portal headings identify destinations and the Atelier heading starts the prompt flow. The Studio routes therefore use the current Newsreader, Cormorant and Manrope roles.

`lib/ui/brand-signature-copy.ts` supplies the current English phrases and holds Vietnamese examples for future copy review. The examples are displayed in the typography specimen. The application keeps its current language routing.

## Font provenance and embedding

The supplied archive contains SVN-Snell Roundhand Script Regular and Bold TTFs and promotional material. STYLEno.1 labels its Vietnamese adaptation for personal use. MyFonts lists a distinct webfont license for the original Linotype family. The archive does not establish web embedding permission for the Vietnamese adaptation, so the project uses Great Vibes Regular instead. [STYLEno.1 release listing](https://www.svnfont.com/viet-hoa-svn-snell-roundhand-script-2-fonts/) · [Linotype webfont licensing listing](https://www.myfonts.com/collections/snell-roundhand-script-font-linotype)

Great Vibes **v1.103 Regular 400** comes from the official Google Fonts tree pinned at `c1eda9233c33ad7775b27efd794f931095cf6133`. Its metadata identifies the original release `v1.103` and source commit `f95eb967a3414e5accd65f4fa653c47f607654fa`. The accompanying SIL OFL 1.1 permits embedding and redistribution under its conditions. The license is included beside the WOFF2 in `public/showcase/fonts/great-vibes-OFL.txt`. [Pinned family metadata](https://raw.githubusercontent.com/google/fonts/c1eda9233c33ad7775b27efd794f931095cf6133/ofl/greatvibes/METADATA.pb) · [Pinned OFL notice](https://raw.githubusercontent.com/google/fonts/c1eda9233c33ad7775b27efd794f931095cf6133/ofl/greatvibes/OFL.txt)

The one-file English and Vietnamese WOFF2 is **93,732 bytes**, down from the 457,588-byte upstream TTF. It retains OpenType shaping tables, font names and combining accents. SHA-256 is `44a5df7a4ba4eb8357bc3cf34a6052ae5f9933932b33a661be51194fdcb4a33b`. The original files in the supplied ZIP are outside the application. The font is fetched on demand from MEMORA’s origin with `font-display: swap` and no preload link.

## Coverage and browser evidence

FontTools found the complete modern Vietnamese upper and lowercase vowel and tone combinations, Đ/đ, the required combining marks and ₫ in the WOFF2. HarfBuzz produced identical glyph IDs, advances and placement for NFC and NFD on 18 specimens, including the full Vietnamese vowel table. Chromium identified Great Vibes Regular as the only rendered face for the English, NFC and NFD specimens.

The existing Manrope, Newsreader, Cormorant Garamond and Lato faces rendered the NFC name and ₫ samples directly. In the same NFD specimen, Manrope used Arial for two glyphs and Newsreader and Cormorant Garamond each used Times New Roman for two glyphs. Lato rendered the entire NFD specimen. For bilingual rollout, normalize translated display strings to NFC and validate the existing faces with a single combined Latin/Vietnamese webfont subset where canonical NFD rendering is required. Preserve the original input for storage and comparisons that depend on exact text.

- Edge rendered both scenes at 390×844, 1366×768, 1920×1080, 2560×1440 and 3840×2160, plus 320×568. Chrome and Playwright WebKit loaded the local signature face at desktop and mobile widths. Actual tab zoom at 125% and 200% kept both headings in view without document overflow. WebKit ran on Windows, with no physical Safari or mobile-device session.
- The delayed-font comparison at 1366×768 showed 0 px of vertical movement at the Hero description and 0 px of Digital Memory heading height change when Great Vibes replaced the fallback. Studio entry generated no request for the signature file. Contrast sampled over the actual scene ranged from 5.91:1 for the Digital Memory signature to 16.93:1 for the mobile Hero. The reduced-contrast specimen shows a simulated projector-like condition.
- The existing desktop Hero opening, desktop envelope scroll reveal, mobile tap reveal and keyboard gallery navigation ran in Edge. The memory modal opened and returned focus on Escape with reduced motion. ESLint and TypeScript passed.

The [local screenshot archive](../../coverage/memora-signature-type/MEMORA-Emotional-Signature.zip) contains matched before/after screens, the full English and Vietnamese specimen, and browser measurements. Screenshot baselines use the pre-change `dev` working tree, including the earlier Studio typography work.
