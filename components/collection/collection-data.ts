export type CollectionProductCraftBeat = {
  label: string;
  title: string;
  body: string;
};

export type CollectionProduct = {
  id: string;
  name: string;
  subtitle: string;
  priceLabel: string;
  metal: string;
  image: string;
  objectPosition?: string;
  /** Ring Studio SKU handoff */
  studioProductId: string;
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

export const collectionSlides: CollectionSlide[] = [
  {
    id: "aurelia",
    eyebrow: "Fingerprint archive",
    title: "Aurelia",
    subtitle: "18K gold, intimate biometric engraving",
    description:
      "A luminous gold band carrying the private texture of touch, hand-finished for vows, anniversaries, and memory rituals.",
    chapter: "01",
    leftImage: "/image/Gold_ring_fingerprint_engraving_202606231943.jpeg",
    productImage: "/image/ring-gold-velvet.png",
    leftObject: "object-[center_48%]",
    productObject: "object-[center_50%]",
    frameOffset: "-translate-x-3 translate-y-4",
    tone: "#f5efe3",
    accent: "text-[#977b42]",
    story: [
      "Aurelia is a gold family built around touch — fingerprint, vow line, and the quiet weight of a band meant to be worn every day.",
      "Each piece shares the same warm alloy language; engraving depth and profile change from one design to the next.",
    ],
    products: [
      {
        id: "aurelia-signet",
        name: "Aurelia Signet",
        subtitle: "Classic print, oval face",
        priceLabel: "From $890",
        metal: "18K yellow gold",
        image: "/image/ring-gold-velvet.png",
        objectPosition: "object-[center_50%]",
        studioProductId: "1",
        leadTime: "14 – 21 days",
        widthRange: "3.2 – 4.0 mm",
        engraving: "Fingerprint, oval face",
        finish: "Hand-polished satin",
        description:
          "The signature Aurelia — an oval face that holds a full print with quiet authority, meant for vows and daily light.",
        story: [
          "Signet begins as a warm oval of eighteen-karat gold — enough surface for a print to read as drawing, not ornament.",
          "At the atelier the fingerprint is captured live; depth stays adjustable until the final cutter pass locks the mark.",
        ],
        gallery: [
          "/image/ring-gold-velvet.png",
          "/image/Gold_ring_fingerprint_engraving_202606231943.jpeg",
          "/image/hoanthanh.png",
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
        id: "aurelia-line",
        name: "Aurelia Line",
        subtitle: "Slim band, continuous print",
        priceLabel: "From $820",
        metal: "18K yellow gold",
        image: "/image/Gold_ring_fingerprint_engraving_202606231943.jpeg",
        objectPosition: "object-[center_48%]",
        studioProductId: "1",
        leadTime: "14 – 21 days",
        widthRange: "2.5 – 3.0 mm",
        engraving: "Continuous fingerprint wrap",
        finish: "Bright inner, satin outer",
        description:
          "A slim Aurelia for those who want the print to travel the band — continuous, quiet, close to the skin.",
        story: [
          "Line keeps the gold language of Aurelia but thins the profile so the engraving can wrap without weight.",
          "The mark prefers raking light; from afar it reads as texture, up close as touch made permanent.",
        ],
        gallery: [
          "/image/Gold_ring_fingerprint_engraving_202606231943.jpeg",
          "/image/ring-gold-velvet.png",
          "/image/khac.jpg",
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
        id: "aurelia-dual",
        name: "Aurelia Dual",
        subtitle: "Two prints, one band",
        priceLabel: "From $980",
        metal: "18K yellow gold",
        image: "/image/hoanthanh.png",
        objectPosition: "object-[center_50%]",
        studioProductId: "1",
        leadTime: "16 – 24 days",
        widthRange: "3.0 – 3.8 mm",
        engraving: "Two fingerprints, paired",
        finish: "Soft satin",
        description:
          "Two prints share one band — a paired Aurelia for people who want both marks held in the same gold.",
        story: [
          "Dual is composed like a duet: two fingerprints balanced so neither overpowers the oval or the wrap.",
          "Studio preview lets you place each print; the atelier captures both live before a single finishing pass.",
        ],
        gallery: [
          "/image/hoanthanh.png",
          "/image/Gold_ring_fingerprint_engraving_202606231943.jpeg",
          "/image/ring-gold-velvet.png",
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
        id: "aurelia-atelier",
        name: "Aurelia Atelier",
        subtitle: "Wide profile, deep cut",
        priceLabel: "From $1,050",
        metal: "18K yellow gold",
        image: "/image/khac.jpg",
        objectPosition: "object-[center_45%]",
        studioProductId: "1",
        leadTime: "18 – 25 days",
        widthRange: "3.8 – 4.5 mm",
        engraving: "Deep fingerprint relief",
        finish: "Sculpted satin",
        description:
          "The widest Aurelia — deep engraving for those who want the print to catch shadow as much as light.",
        story: [
          "Atelier is the boldest cut in the chapter: more metal, deeper relief, a face that reads across a room.",
          "Depth is tuned at the bench so the print stays wearable — drama without sharp edges.",
        ],
        gallery: [
          "/image/khac.jpg",
          "/image/ring-gold-velvet.png",
          "/image/hoanthanh.png",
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
  },
  {
    id: "nocturne",
    eyebrow: "Midnight silver",
    title: "Nocturne",
    subtitle: "Cool silver, sculptural shadow",
    description:
      "A restrained silver silhouette made for low light, crisp tailoring, and the quiet drama of a ring seen close.",
    chapter: "02",
    leftImage: "/image/khac.jpg",
    productImage: "/image/ring-silver-pedestal.png",
    leftObject: "object-[center_50%]",
    productObject: "object-[center_50%]",
    frameOffset: "translate-x-4 -translate-y-3",
    tone: "#e8edf0",
    accent: "text-[#526775]",
    story: [
      "Nocturne collects cool metal studies — matte faces, long shadows, engraving that appears only when light rakes the band.",
      "Pulse and print share the same quiet grammar; each product shifts width, finish, and how much the mark is allowed to speak.",
    ],
    products: [
      {
        id: "nocturne-pulse",
        name: "Nocturne Pulse",
        subtitle: "Heartbeat waveform",
        priceLabel: "From $720",
        metal: "Sterling silver",
        image: "/image/ring-silver-pedestal.png",
        objectPosition: "object-[center_50%]",
        studioProductId: "2",
        leadTime: "12 – 18 days",
        widthRange: "2.4 – 3.2 mm",
        engraving: "Live pulse waveform",
        finish: "Matte graphite",
        description:
          "A cool silver band that holds a heartbeat as a continuous line — visible when light rakes, quiet otherwise.",
        story: [
          "Pulse is captured at the atelier and mapped as a shallow waveform that prefers dusk over daylight glare.",
          "The silhouette stays architectural; the rhythm is the only ornament.",
        ],
        gallery: [
          "/image/ring-silver-pedestal.png",
          "/image/khac.jpg",
          "/image/ring-silver-slate.png",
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
          "Pulse’s page keeps the waveform archive — a short note, a date, light enough to stay private.",
      },
      {
        id: "nocturne-slate",
        name: "Nocturne Slate",
        subtitle: "Brushed plane, shallow print",
        priceLabel: "From $690",
        metal: "Sterling silver",
        image: "/image/ring-silver-slate.png",
        objectPosition: "object-[center_50%]",
        studioProductId: "2",
        leadTime: "12 – 18 days",
        widthRange: "2.2 – 3.0 mm",
        engraving: "Shallow fingerprint",
        finish: "Linear brush",
        description:
          "A brushed Nocturne plane where the print sits almost flush — texture first, mark second.",
        story: [
          "Slate is for people who want fingerprint without spectacle — a brush that eats glare, a cut that barely breaks the surface.",
          "It pairs with dark clothes and low rooms; the mark appears when you tip the hand.",
        ],
        gallery: [
          "/image/ring-silver-slate.png",
          "/image/ring-silver-pedestal.png",
          "/image/khac.jpg",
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
        id: "nocturne-edge",
        name: "Nocturne Edge",
        subtitle: "Architectural square profile",
        priceLabel: "From $760",
        metal: "White gold option",
        image: "/image/khac.jpg",
        objectPosition: "object-[center_50%]",
        studioProductId: "2",
        leadTime: "14 – 20 days",
        widthRange: "2.8 – 3.6 mm",
        engraving: "Pulse or print, corner-set",
        finish: "Soft-square satin",
        description:
          "Square in spirit, softened at the corners — Nocturne for tailored wrists and precise engraving placement.",
        story: [
          "Edge borrows from joinery more than jewelry: planes meet, corners ease, engraving can sit like a seal on one face.",
          "White gold or silver — same silhouette, cooler or warmer night.",
        ],
        gallery: [
          "/image/khac.jpg",
          "/image/ring-silver-slate.png",
          "/image/ring-silver-pedestal.png",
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
            body: "Pulse or print placed like a maker’s stamp — one face, clear intent.",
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
  },
  {
    id: "rose-memory",
    eyebrow: "Rose signature",
    title: "Roseraie",
    subtitle: "Rose gold with a softened inner glow",
    description:
      "Warm metal and personal engraving meet in a romantic edition designed to feel inherited from tomorrow.",
    chapter: "03",
    leftImage: "/image/f7a0d28e-651c-4a85-ab8e-81263210534e.jpg",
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
    products: [
      {
        id: "roseraie-vow",
        name: "Roseraie Vow",
        subtitle: "Voice pattern wrap",
        priceLabel: "From $680",
        metal: "14K rose gold",
        image: "/image/ring-rose-gold.png",
        objectPosition: "object-[center_52%]",
        studioProductId: "3",
        leadTime: "10 – 16 days",
        widthRange: "2.6 – 3.4 mm",
        engraving: "Voice waveform wrap",
        finish: "Warm satin",
        description:
          "Spoken words become a wrap of fine marks — Roseraie’s full-voice band for vows and private phrases.",
        story: [
          "Vow translates audio into pattern that circles the gold. From afar it is texture; spoken meaning stays between you.",
          "Record at the atelier or bring a file — mapping is checked before the cutter ever touches metal.",
        ],
        gallery: [
          "/image/ring-rose-gold.png",
          "/image/f7a0d28e-651c-4a85-ab8e-81263210534e.jpg",
          "/image/hoanthanh.png",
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
        id: "roseraie-letter",
        name: "Roseraie Letter",
        subtitle: "Inner phrase, soft polish",
        priceLabel: "From $640",
        metal: "14K rose gold",
        image: "/image/f7a0d28e-651c-4a85-ab8e-81263210534e.jpg",
        objectPosition: "object-[center_48%]",
        studioProductId: "3",
        leadTime: "10 – 16 days",
        widthRange: "2.4 – 3.2 mm",
        engraving: "Inner curve phrase",
        finish: "Mirror-soft inner",
        description:
          "A quieter Roseraie — the message lives on the inner curve, felt more than shown.",
        story: [
          "Letter keeps the outer face almost plain. The phrase sits against the skin — inheritance without display.",
          "Length is limited by the curve; we help you choose words that fit as well as they mean.",
        ],
        gallery: [
          "/image/f7a0d28e-651c-4a85-ab8e-81263210534e.jpg",
          "/image/ring-rose-gold.png",
          "/image/92364128-210d-44d0-987f-58e78c348e83.jpg",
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
        id: "roseraie-bloom",
        name: "Roseraie Bloom",
        subtitle: "Partial wrap, open face",
        priceLabel: "From $710",
        metal: "14K rose gold",
        image: "/image/hoanthanh.png",
        objectPosition: "object-[center_50%]",
        studioProductId: "3",
        leadTime: "12 – 18 days",
        widthRange: "2.8 – 3.6 mm",
        engraving: "Partial voice wrap",
        finish: "Open satin face",
        description:
          "Pattern on part of the band, open face elsewhere — Roseraie with breathing room.",
        story: [
          "Bloom leaves negative space intentional. Engraving blooms across one arc; the rest of the gold stays quiet.",
          "Studio preview shows where the wrap starts and stops before metal is cut.",
        ],
        gallery: [
          "/image/hoanthanh.png",
          "/image/ring-rose-gold.png",
          "/image/f7a0d28e-651c-4a85-ab8e-81263210534e.jpg",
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
        id: "roseraie-heir",
        name: "Roseraie Heir",
        subtitle: "Wide comfort fit",
        priceLabel: "From $790",
        metal: "14K rose gold",
        image: "/image/92364128-210d-44d0-987f-58e78c348e83.jpg",
        objectPosition: "object-[center_45%]",
        studioProductId: "3",
        leadTime: "14 – 20 days",
        widthRange: "3.4 – 4.2 mm",
        engraving: "Voice or vow, deep wrap",
        finish: "Inherited satin",
        description:
          "The widest Roseraie — comfort-fit mass and deeper pattern for pieces meant to be passed on.",
        story: [
          "Heir is built to feel already lived-in: more gold, softer shoulders, engraving that will still read decades on.",
          "It is the chapter’s keepsake scale — romantic without fragility.",
        ],
        gallery: [
          "/image/92364128-210d-44d0-987f-58e78c348e83.jpg",
          "/image/ring-rose-gold.png",
          "/image/hoanthanh.png",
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
  },
  {
    id: "lavender",
    eyebrow: "Soft light edition",
    title: "Lumiere",
    subtitle: "Pale silver, lavender reflection",
    description:
      "An ethereal ring study with a clean biometric line, balanced between jewelry object and personal keepsake.",
    chapter: "04",
    leftImage: "/image/ca4dbae6-f619-483a-85af-d828a5434841.jpg",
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
    products: [
      {
        id: "lumiere-veil",
        name: "Lumiere Veil",
        subtitle: "Pale band, single print",
        priceLabel: "From $890",
        metal: "Pale silver",
        image: "/image/ring-silver-lavender.png",
        objectPosition: "object-[center_52%]",
        studioProductId: "1",
        leadTime: "14 – 21 days",
        widthRange: "2.0 – 2.8 mm",
        engraving: "Single fingerprint line",
        finish: "Soft satin veil",
        description:
          "The lightest Lumiere — a pale band and one clean print drawn with architectural calm.",
        story: [
          "Veil is almost air: thin enough to feel effortless, precise enough that the print reads as drawing.",
          "Negative space is the design. The mark never competes with the silhouette.",
        ],
        gallery: [
          "/image/ring-silver-lavender.png",
          "/image/ca4dbae6-f619-483a-85af-d828a5434841.jpg",
          "/image/ring-silver-slate.png",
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
        id: "lumiere-arc",
        name: "Lumiere Arc",
        subtitle: "Open curve profile",
        priceLabel: "From $840",
        metal: "White gold option",
        image: "/image/ca4dbae6-f619-483a-85af-d828a5434841.jpg",
        objectPosition: "object-[center_45%]",
        studioProductId: "1",
        leadTime: "14 – 21 days",
        widthRange: "2.2 – 3.0 mm",
        engraving: "Print along the arc",
        finish: "Open bright edge",
        description:
          "An open-curve Lumiere — the band lifts slightly, engraving follows the arc like a drawn gesture.",
        story: [
          "Arc changes posture more than metal. The profile opens; light slips under the edge; the print rides the curve.",
          "White gold keeps the lavender room tone cooler; silver keeps it softer.",
        ],
        gallery: [
          "/image/ca4dbae6-f619-483a-85af-d828a5434841.jpg",
          "/image/ring-silver-lavender.png",
          "/image/memory-portal-ring.png",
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
        id: "lumiere-mist",
        name: "Lumiere Mist",
        subtitle: "Satin face, light cut",
        priceLabel: "From $860",
        metal: "Pale silver",
        image: "/image/ring-silver-slate.png",
        objectPosition: "object-[center_50%]",
        studioProductId: "1",
        leadTime: "12 – 18 days",
        widthRange: "2.4 – 3.2 mm",
        engraving: "Light fingerprint mist",
        finish: "Diffuse satin",
        description:
          "A misted Lumiere face — light cut into diffuse satin so the print feels half-remembered.",
        story: [
          "Mist softens the biometric line until it behaves like weather on metal — there, then almost gone.",
          "It is the chapter’s quietest read: for people who want presence without declaration.",
        ],
        gallery: [
          "/image/ring-silver-slate.png",
          "/image/ring-silver-lavender.png",
          "/image/ca4dbae6-f619-483a-85af-d828a5434841.jpg",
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
  },
];

export function getCollectionSlideById(id: string): CollectionSlide | undefined {
  return collectionSlides.find((slide) => slide.id === id);
}

export function getAllCollectionIds(): string[] {
  return collectionSlides.map((slide) => slide.id);
}

export function getCollectionProduct(
  collectionId: string,
  productId: string,
): CollectionProduct | undefined {
  return getCollectionSlideById(collectionId)?.products.find(
    (product) => product.id === productId,
  );
}

export function getCollectionProductContext(
  collectionId: string,
  productId: string,
) {
  const slide = getCollectionSlideById(collectionId);
  if (!slide) return undefined;
  const product = slide.products.find((item) => item.id === productId);
  if (!product) return undefined;
  const siblings = slide.products.filter((item) => item.id !== productId);
  return { slide, product, siblings };
}

export function getAllCollectionProductParams(): {
  id: string;
  productId: string;
}[] {
  return collectionSlides.flatMap((slide) =>
    slide.products.map((product) => ({
      id: slide.id,
      productId: product.id,
    })),
  );
}
