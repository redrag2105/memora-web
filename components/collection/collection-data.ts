import { collectionOpeningTone } from "./collection-split-layout";

export type CollectionProductCraftBeat = {
  label: string;
  title: string;
  body: string;
};

export type CollectionProduct = {
  id: string;
  name: string;
  subtitle: string;
  /** Numeric base price from catalog (VND). */
  basePrice: number;
  priceLabel: string;
  metal: string;
  image: string;
  objectPosition?: string;
  /** Ring Studio / catalog product id */
  studioProductId: string;
  /** GLB / 3D model URL from catalog when available */
  model3dUrl?: string;
  /** Base material swatch from catalog material renderConfig. */
  metalColor?: string;
  /** Optional PBR overrides from material renderConfig. */
  finishRoughness?: number;
  finishMetalness?: number;
  /** Primary gemstone label/color resolved from catalog. */
  stoneLabel?: string;
  stoneColor?: string;
  stoneTransmission?: number;
  stoneIor?: number;
  stoneRoughness?: number;
  stoneMetalness?: number;
  leadTime: string;
  widthRange: string;
  engraving: string;
  finish: string;
  description: string;
  story: [string, string];
  gallery: string[];
  craftBeats: CollectionProductCraftBeat[];
  memoryNote: string;
};

/** Chapter shown in the /collection slider and detailed at /collection/[id] */
export type CollectionSlide = {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  description: string;
  chapter: string;
  leftImage: string;
  productImage: string;
  leftObject: string;
  productObject: string;
  frameOffset: string;
  tone: string;
  accent: string;
  story: [string, string];
  products: CollectionProduct[];
};

/** Editorial chapter mocks — products are filled from the catalog API. */
export type CollectionChapter = Omit<CollectionSlide, "products">;

/** Per-slot editorial copy reused when hydrating API products into a chapter. */
export type CollectionProductEditorial = Pick<
  CollectionProduct,
  | "subtitle"
  | "leadTime"
  | "widthRange"
  | "engraving"
  | "finish"
  | "story"
  | "craftBeats"
  | "memoryNote"
  | "objectPosition"
>;

export const collectionChapters: CollectionChapter[] = [
  {
    id: "aurelia",
    eyebrow: "Fingerprint archive",
    title: "Aurelia",
    subtitle: "18K gold, intimate biometric engraving",
    description:
      "A luminous gold band carrying the private texture of touch, hand-finished for vows, anniversaries, and memory rituals.",
    chapter: "01",
    leftImage: "/image/ring-fingerprint-gold.jpeg",
    productImage: "/image/ring-gold-velvet.png",
    leftObject: "object-[center_48%]",
    productObject: "object-[center_50%]",
    frameOffset: "-translate-x-3 translate-y-4",
    tone: collectionOpeningTone,
    accent: "text-[#977b42]",
    story: [
      "Aurelia is a gold family built around touch — fingerprint, vow line, and the quiet weight of a band meant to be worn every day.",
      "Each piece shares the same warm alloy language; engraving depth and profile change from one design to the next.",
    ],
  },
  {
    id: "nocturne",
    eyebrow: "Midnight silver",
    title: "Nocturne",
    subtitle: "Cool silver, sculptural shadow",
    description:
      "A restrained silver silhouette made for low light, crisp tailoring, and the quiet drama of a ring seen close.",
    chapter: "02",
    leftImage: "/image/ring-engraving.jpg",
    productImage: "/image/ring-silver-pedestal.png",
    leftObject: "object-[center_50%]",
    productObject: "object-[center_50%]",
    frameOffset: "translate-x-4 -translate-y-3",
    tone: "#e8edf0",
    accent: "text-[#526775]",
    story: [
      "Nocturne collects cool metal studies — matte faces, long shadows, engraving that appears only when light rakes the band.",
      "Soundwave and print share the same quiet grammar; each product shifts width, finish, and how much the mark is allowed to speak.",
    ],
  },
  {
    id: "rose-memory",
    eyebrow: "Rose signature",
    title: "Roseraie",
    subtitle: "Rose gold with a softened inner glow",
    description:
      "Warm metal and personal engraving meet in a romantic edition designed to feel inherited from tomorrow.",
    chapter: "03",
    leftImage: "/image/ring-rose-gold.png",
    productImage: "/image/ring-rose-gold.png",
    leftObject: "object-[center_48%]",
    productObject: "object-[center_52%]",
    frameOffset: "-translate-x-4 -translate-y-2",
    tone: "#f4e6df",
    accent: "text-[#9f6756]",
    story: [
      "Roseraie is the rose-gold chapter — vows, voice patterns, and bands that feel already inherited.",
      "Shared alloy, different intimacy: full wrap, partial mark, or a single phrase held on the inner curve.",
    ],
  },
  {
    id: "lavender",
    eyebrow: "Soft light edition",
    title: "Lumiere",
    subtitle: "Pale silver, lavender reflection",
    description:
      "An ethereal ring study with a clean biometric line, balanced between jewelry object and personal keepsake.",
    chapter: "04",
    leftImage: "/image/ring-silver-lavender.png",
    productImage: "/image/ring-silver-lavender.png",
    leftObject: "object-[center_45%]",
    productObject: "object-[center_52%]",
    frameOffset: "translate-x-3 translate-y-5",
    tone: "#ece9f4",
    accent: "text-[#6d6386]",
    story: [
      "Lumiere gathers pale-metal pieces for soft light — generous negative space, a biometric line drawn like architecture.",
      "Each product keeps the airy silhouette; engraving placement and band height are what change the mood.",
    ],
  },
];

/** Editorial slots (3–4 per chapter) — catalog products fill name/price/media. */
export const collectionProductEditorials: Record<
  string,
  CollectionProductEditorial[]
> = {
  aurelia: [
    {
      subtitle: "Classic print, oval face",
      objectPosition: "object-[center_50%]",
      leadTime: "14 – 21 days",
      widthRange: "3.2 – 4.0 mm",
      engraving: "Fingerprint, oval face",
      finish: "Hand-polished satin",
      story: [
        "Signet begins as a warm oval of eighteen-karat gold — enough surface for a print to read as drawing, not ornament.",
        "At the atelier the fingerprint is captured live; depth stays adjustable until the final cutter pass locks the mark.",
      ],
      craftBeats: [
        {
          label: "01 — Alloy",
          title: "Gold for the oval",
          body: "Eighteen-karat yellow gold is cast into a soft oval profile — luminous in candlelight, comfortable for every day.",
        },
        {
          label: "02 — Engraving",
          title: "Print on the face",
          body: "Your fingerprint lands as layered micro-lines across the signet face. Scale and depth stay open until the atelier seal.",
        },
        {
          label: "03 — Finish",
          title: "Satin, then sealed",
          body: "A hand-polished satin plane, eased edges, and a memory card paired before the ring leaves the bench.",
        },
      ],
      memoryNote:
        "Signet ships with a memory card — the print on gold, the story on a private page only one person opens.",
    },
    {
      subtitle: "Slim band, continuous print",
      objectPosition: "object-[center_48%]",
      leadTime: "14 – 21 days",
      widthRange: "2.5 – 3.0 mm",
      engraving: "Continuous fingerprint wrap",
      finish: "Bright inner, satin outer",
      story: [
        "Line keeps the gold language of Aurelia but thins the profile so the engraving can wrap without weight.",
        "The mark prefers raking light; from afar it reads as texture, up close as touch made permanent.",
      ],
      craftBeats: [
        {
          label: "01 — Alloy",
          title: "Drawn slim",
          body: "Gold is drawn to a narrow comfort fit — enough body for engraving, little enough to disappear under a cuff.",
        },
        {
          label: "02 — Engraving",
          title: "A continuous line",
          body: "Fingerprint runs as a single ribbon. Placement can sit outer, inner, or split across both faces.",
        },
        {
          label: "03 — Finish",
          title: "Two surfaces",
          body: "Satin outside, bright inside — contrast that keeps the wrap readable without glare.",
        },
      ],
      memoryNote:
        "Line’s card keeps the same hush: a date, a note, the print that circles the finger.",
    },
    {
      subtitle: "Two prints, one band",
      objectPosition: "object-[center_50%]",
      leadTime: "16 – 24 days",
      widthRange: "3.0 – 3.8 mm",
      engraving: "Two fingerprints, paired",
      finish: "Soft satin",
      story: [
        "Dual is composed like a duet: two fingerprints balanced so neither overpowers the oval or the wrap.",
        "Studio preview lets you place each print; the atelier captures both live before a single finishing pass.",
      ],
      craftBeats: [
        {
          label: "01 — Alloy",
          title: "Room for two",
          body: "A slightly wider profile gives each print space without turning the band into a plaque.",
        },
        {
          label: "02 — Engraving",
          title: "Paired marks",
          body: "Two live captures, one composition. Alignment is checked under loupe before the cutter runs.",
        },
        {
          label: "03 — Finish",
          title: "One polish",
          body: "A single satin finish ties both marks into one object — then the dual memory card is sealed.",
        },
      ],
      memoryNote:
        "Dual’s memory page can hold two voices, two dates — or one shared secret.",
    },
    {
      subtitle: "Wide profile, deep cut",
      objectPosition: "object-[center_45%]",
      leadTime: "18 – 25 days",
      widthRange: "3.8 – 4.5 mm",
      engraving: "Deep fingerprint relief",
      finish: "Sculpted satin",
      story: [
        "Atelier is the boldest cut in the chapter: more metal, deeper relief, a face that reads across a room.",
        "Depth is tuned at the bench so the print stays wearable — drama without sharp edges.",
      ],
      craftBeats: [
        {
          label: "01 — Alloy",
          title: "Mass with grace",
          body: "Extra gold in the profile, still balanced for daily wear — weight you notice, never drag.",
        },
        {
          label: "02 — Engraving",
          title: "Deep relief",
          body: "Micron passes build height in the print. Light falls into the valleys; ridges stay soft to the touch.",
        },
        {
          label: "03 — Finish",
          title: "Sculpted satin",
          body: "Edges eased by hand. Memory card themes lean warm gold and archive black.",
        },
      ],
      memoryNote:
        "Atelier’s card matches the band’s gravity — a private archive for the print that casts its own shadow.",
    },
  ],
  nocturne: [
    {
      subtitle: "Personal soundwave",
      objectPosition: "object-[center_50%]",
      leadTime: "12 – 18 days",
      widthRange: "2.4 – 3.2 mm",
      engraving: "Customer-provided soundwave",
      finish: "Matte graphite",
      story: [
        "Audio is provided from the Customer’s personal device and mapped as a shallow waveform that prefers dusk over daylight glare.",
        "The silhouette stays architectural; the rhythm is the only ornament.",
      ],
      craftBeats: [
        {
          label: "01 — Alloy",
          title: "Silver in shadow",
          body: "Sterling shaped for crisp edges and a matte face that softens under city light.",
        },
        {
          label: "02 — Engraving",
          title: "A line for low light",
          body: "Waveform cut shallow and continuous — meant to catch at an angle, not shout across a room.",
        },
        {
          label: "03 — Finish",
          title: "Graphite hush",
          body: "Brushed planes, refined inner polish, a memory card tuned to midnight themes.",
        },
      ],
      memoryNote:
        "The private page keeps the soundwave archive — a short note, a date, light enough to stay personal.",
    },
    {
      subtitle: "Brushed plane, shallow print",
      objectPosition: "object-[center_50%]",
      leadTime: "12 – 18 days",
      widthRange: "2.2 – 3.0 mm",
      engraving: "Shallow fingerprint",
      finish: "Linear brush",
      story: [
        "Slate is for people who want fingerprint without spectacle — a brush that eats glare, a cut that barely breaks the surface.",
        "It pairs with dark clothes and low rooms; the mark appears when you tip the hand.",
      ],
      craftBeats: [
        {
          label: "01 — Alloy",
          title: "Flat calm",
          body: "A planar profile with soft shoulders — more architecture than jewelry flourish.",
        },
        {
          label: "02 — Engraving",
          title: "Nearly flush",
          body: "Shallow print keyed to the brush direction so light and mark travel together.",
        },
        {
          label: "03 — Finish",
          title: "Linear brush",
          body: "One consistent grain. Inner curve left brighter for comfort against skin.",
        },
      ],
      memoryNote:
        "Slate’s card is graphite-quiet — the print stays on the band; the story stays behind a Secret.",
    },
    {
      subtitle: "Architectural square profile",
      objectPosition: "object-[center_50%]",
      leadTime: "14 – 20 days",
      widthRange: "2.8 – 3.6 mm",
      engraving: "Soundwave or print, corner-set",
      finish: "Soft-square satin",
      story: [
        "Edge borrows from joinery more than jewelry: planes meet, corners ease, engraving can sit like a seal on one face.",
        "White gold or silver — same silhouette, cooler or warmer night.",
      ],
      craftBeats: [
        {
          label: "01 — Alloy",
          title: "Squared, then eased",
          body: "Profile milled crisp, then hand-eased so the square never bites the finger.",
        },
        {
          label: "02 — Engraving",
          title: "Corner-set mark",
          body: "Soundwave or print placed like a maker’s stamp — one face, clear intent.",
        },
        {
          label: "03 — Finish",
          title: "Soft-square satin",
          body: "Satin that holds edges without glitter. Memory themes lean slate and ink.",
        },
      ],
      memoryNote:
        "Edge keeps the archive architectural — few fields, sharp typography, one waveform or print.",
    },
  ],
  "rose-memory": [
    {
      subtitle: "Voice pattern wrap",
      objectPosition: "object-[center_52%]",
      leadTime: "10 – 16 days",
      widthRange: "2.6 – 3.4 mm",
      engraving: "Voice waveform wrap",
      finish: "Warm satin",
      story: [
        "Vow translates audio into pattern that circles the gold. From afar it is texture; spoken meaning stays between you.",
        "Record at the atelier or bring a file — mapping is checked before the cutter ever touches metal.",
      ],
      craftBeats: [
        {
          label: "01 — Alloy",
          title: "Rose, not blush",
          body: "Fourteen-karat rose gold chosen for depth — copper warmth that ages kindly.",
        },
        {
          label: "02 — Engraving",
          title: "Voice into pattern",
          body: "Wave mapping wraps full or partial. Density tuned so the band stays wearable.",
        },
        {
          label: "03 — Finish",
          title: "Warm satin",
          body: "Polish that leaves enough tooth for the pattern to catch. Audio vault sealed on the card.",
        },
      ],
      memoryNote:
        "Vow’s card plays back what the band only suggests — encrypted audio beside the Secret.",
    },
    {
      subtitle: "Inner phrase, soft polish",
      objectPosition: "object-[center_48%]",
      leadTime: "10 – 16 days",
      widthRange: "2.4 – 3.2 mm",
      engraving: "Inner curve phrase",
      finish: "Mirror-soft inner",
      story: [
        "Letter keeps the outer face almost plain. The phrase sits against the skin — inheritance without display.",
        "Length is limited by the curve; we help you choose words that fit as well as they mean.",
      ],
      craftBeats: [
        {
          label: "01 — Alloy",
          title: "Comfort first",
          body: "A rounded inner profile so the engraved phrase never abrades.",
        },
        {
          label: "02 — Engraving",
          title: "Words inside",
          body: "Fine lettering along the inner curve — checked for depth under magnification.",
        },
        {
          label: "03 — Finish",
          title: "Soft mirror",
          body: "Outer satin, inner near-mirror. The phrase flashes only when the ring turns.",
        },
      ],
      memoryNote:
        "Letter’s page can hold the longer text the band cannot — a full vow beside the short line in gold.",
    },
    {
      subtitle: "Partial wrap, open face",
      objectPosition: "object-[center_50%]",
      leadTime: "12 – 18 days",
      widthRange: "2.8 – 3.6 mm",
      engraving: "Partial voice wrap",
      finish: "Open satin face",
      story: [
        "Bloom leaves negative space intentional. Engraving blooms across one arc; the rest of the gold stays quiet.",
        "Studio preview shows where the wrap starts and stops before metal is cut.",
      ],
      craftBeats: [
        {
          label: "01 — Alloy",
          title: "Balanced arc",
          body: "Profile tuned so partial engraving doesn’t visually unbalance the hand.",
        },
        {
          label: "02 — Engraving",
          title: "Where it blooms",
          body: "Voice pattern fades cleanly at the edges of the chosen arc.",
        },
        {
          label: "03 — Finish",
          title: "Open face",
          body: "Unmarked gold kept luminous. Memory themes lean rose and paper-warm.",
        },
      ],
      memoryNote:
        "Bloom’s card can carry the full recording while the band only wears a chapter of it.",
    },
    {
      subtitle: "Wide comfort fit",
      objectPosition: "object-[center_45%]",
      leadTime: "14 – 20 days",
      widthRange: "3.4 – 4.2 mm",
      engraving: "Voice or vow, deep wrap",
      finish: "Inherited satin",
      story: [
        "Heir is built to feel already lived-in: more gold, softer shoulders, engraving that will still read decades on.",
        "It is the chapter’s keepsake scale — romantic without fragility.",
      ],
      craftBeats: [
        {
          label: "01 — Alloy",
          title: "Comfort mass",
          body: "Wide comfort fit with weight distributed so the band sits true through years of wear.",
        },
        {
          label: "02 — Engraving",
          title: "Deep enough to last",
          body: "Pattern cut with future polish in mind — readable after gentle re-finishing.",
        },
        {
          label: "03 — Finish",
          title: "Inherited satin",
          body: "A finish that anticipates patina. Card themes feel archival, not temporary.",
        },
      ],
      memoryNote:
        "Heir’s memory page is built to outlast trends — dates, audio, and a Secret for whoever receives it next.",
    },
  ],
  lavender: [
    {
      subtitle: "Pale band, single print",
      objectPosition: "object-[center_52%]",
      leadTime: "14 – 21 days",
      widthRange: "2.0 – 2.8 mm",
      engraving: "Single fingerprint line",
      finish: "Soft satin veil",
      story: [
        "Veil is almost air: thin enough to feel effortless, precise enough that the print reads as drawing.",
        "Negative space is the design. The mark never competes with the silhouette.",
      ],
      craftBeats: [
        {
          label: "01 — Alloy",
          title: "Light held in metal",
          body: "Pale alloy milled thin without flex — engraving needs a true plane.",
        },
        {
          label: "02 — Engraving",
          title: "One clear line",
          body: "Fingerprint placed with generous empty gold around it.",
        },
        {
          label: "03 — Finish",
          title: "Veil satin",
          body: "Exterior soft, inner curve bright. Memory themes lean lavender hour.",
        },
      ],
      memoryNote:
        "Veil’s card unlocks the same quiet: print, date, and whatever you leave unsaid.",
    },
    {
      subtitle: "Open curve profile",
      objectPosition: "object-[center_45%]",
      leadTime: "14 – 21 days",
      widthRange: "2.2 – 3.0 mm",
      engraving: "Print along the arc",
      finish: "Open bright edge",
      story: [
        "Arc changes posture more than metal. The profile opens; light slips under the edge; the print rides the curve.",
        "White gold keeps the lavender room tone cooler; silver keeps it softer.",
      ],
      craftBeats: [
        {
          label: "01 — Alloy",
          title: "Curve without thinness",
          body: "Open profile engineered so the arc never feels fragile on the finger.",
        },
        {
          label: "02 — Engraving",
          title: "Along the gesture",
          body: "Print mapped to the curve’s high line — checked in 3D preview before cut.",
        },
        {
          label: "03 — Finish",
          title: "Bright edge",
          body: "A thin bright rim catches soft light; faces stay satin.",
        },
      ],
      memoryNote:
        "Arc’s page feels airy — sparse fields, one image, the print that follows the open curve.",
    },
    {
      subtitle: "Satin face, light cut",
      objectPosition: "object-[center_50%]",
      leadTime: "12 – 18 days",
      widthRange: "2.4 – 3.2 mm",
      engraving: "Light fingerprint mist",
      finish: "Diffuse satin",
      story: [
        "Mist softens the biometric line until it behaves like weather on metal — there, then almost gone.",
        "It is the chapter’s quietest read: for people who want presence without declaration.",
      ],
      craftBeats: [
        {
          label: "01 — Alloy",
          title: "Even plane",
          body: "A true face so a light cut still registers under soft light.",
        },
        {
          label: "02 — Engraving",
          title: "Mist depth",
          body: "Shallower than Veil — more suggestion than inscription.",
        },
        {
          label: "03 — Finish",
          title: "Diffuse satin",
          body: "Grain that scatters glare. Card themes stay pale and spare.",
        },
      ],
      memoryNote:
        "Mist keeps the memory page understated — a line of text, a hush of audio, the print that almost disappears.",
    },
  ],
};

const FALLBACK_EDITORIAL: CollectionProductEditorial = {
  subtitle: "Made to order",
  leadTime: "14 – 21 days",
  widthRange: "2.5 – 3.5 mm",
  engraving: "Personal biometric mark",
  finish: "Hand-finished satin",
  story: [
    "Each band begins as a quiet silhouette — metal chosen for daily wear, surface ready for a private mark.",
    "At the atelier, engraving depth and placement stay open until the final cutter pass seals the piece.",
  ],
  craftBeats: [
    {
      label: "01 — Alloy",
      title: "Metal for every day",
      body: "The alloy is cast and milled for comfort — luminous enough to catch light, soft enough for constant wear.",
    },
    {
      label: "02 — Engraving",
      title: "Your mark",
      body: "Fingerprint or voice pattern is cut with adjustable depth after the production design is approved.",
    },
    {
      label: "03 — Finish",
      title: "Satin, then sealed",
      body: "Edges eased by hand, finish locked, memory card paired before the ring leaves the bench.",
    },
  ],
  memoryNote:
    "Each piece ships with a memory card — the mark on metal, the story on a private page.",
};

export function getCollectionChapterById(
  id: string,
): CollectionChapter | undefined {
  return collectionChapters.find((chapter) => chapter.id === id);
}

export function getAllCollectionIds(): string[] {
  return collectionChapters.map((chapter) => chapter.id);
}

export function getProductEditorial(
  collectionId: string,
  slotIndex: number,
): CollectionProductEditorial {
  const slots = collectionProductEditorials[collectionId];
  if (!slots?.length) return FALLBACK_EDITORIAL;
  return slots[slotIndex % slots.length] ?? FALLBACK_EDITORIAL;
}

/** @deprecated Prefer hydrated helpers — empty products until hydrated from API. */
export const collectionSlides: CollectionSlide[] = collectionChapters.map(
  (chapter) => ({ ...chapter, products: [] }),
);

export function getCollectionSlideById(id: string): CollectionSlide | undefined {
  return collectionSlides.find((slide) => slide.id === id);
}
