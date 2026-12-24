import { consultationId } from "@/lib/account-consultation";
import { isProductDetailPath } from "./storefront-navigation";

type Topic = readonly [label: string, question: string];
const discovery: Topic[] = [
  ["Find a ring", "Can you help me find a ring that suits me?"],
  ["Choose a gift", "Which published ring collections could I explore for a gift?"],
  ["Explore collections", "How do I compare the MEMORA collections?"],
];

const topics = {
  discovery,
  product: [
    ["Find my size", "How can I measure my ring size for this design?"],
    ["Compare materials and stones", "Which materials and gemstones does this ring support? Please refer me to the product options if unavailable."],
    ["Explore engraving", "Which engraving options are supported for this ring?"],
  ],
  gate: [
    ["Start with a preset", "How does starting from an existing ring design work?"],
    ["Start with an idea", "How does creating an original shape in Studio differ from starting with a preset?"],
  ],
  studio: [
    ["Describe a ring shape", "How should I describe the ring blank for the shape preview in Studio?"],
    ["Place gemstones", "How do I configure gemstone settings and placement in Studio?"],
    ["Set up engraving", "How do Fingerprint, SoundWave and Text setup work where supported in Studio?"],
  ],
  purchase: [
    ["Understand the deposit", "Where can I review the deposit and payment terms for my checkout?"],
    ["Delivery and verification", "How can I check delivery or pickup options and verify my contact details?"],
    ["Plan my engraving", "When can I complete my personalization after the first deposit?"],
  ],
  order: [
    ["Check my order", "Where can I securely check my order status and available next steps?"],
    ["Personalization after purchase", "Where can I check whether my order needs engraving setup or supports Digital Memory?"],
  ],
  memory: [
    ["Design my keepsake", "How do I choose a letter template and envelope and preview my Digital Memory?"],
    ["Check eligibility", "When can eligible Fingerprint or SoundWave customers design their Digital Memory?"],
  ],
  care: [
    ["Care for my ring", "How can I find the published warranty terms and recommended ring care?"],
    ["Measure my ring size", "How can I use the MEMORA sizing guide?"],
  ],
} satisfies Record<string, Topic[]>;

const contexts = {
  discovery: "Collections", product: "Product detail", gate: "Studio entry", studio: "Studio",
  purchase: "Cart and checkout", order: "Order support", memory: "Digital Memory", care: "Ring care", profile: "Your account",
};
type Kind = keyof typeof contexts;

type HelpAction = { label: string } & ({ href: string } | { explanation: string });
const sizing = { label: "Find your ring size", href: "/sizing?scale=memora#how-to-measure" };
const collections = { label: "Explore collections", href: "/collection" };
const orderStatus = { label: "Find your order or delivery details", href: "/order-status" };
const designGuide = { label: "Understand the two Studio paths",
  explanation: "Use a published preset as your starting point, or create a new ring shape from an idea. The Studio preview helps you review your choices before proceeding." };
const memoryGuide = { label: "Understand Digital Memory",
  explanation: "For eligible Fingerprint or SoundWave rings, Digital Memory can carry a private letter. Use your ring or order screen to confirm eligibility and available timing." };
const careGuide = { label: "Caring for your ring",
  explanation: "Use a soft cloth and keep your ring away from household cleaners. For servicing, check the published terms for your ring or contact MEMORA." };
const studioHelp: Readonly<Record<string, HelpAction>> = {
  shape: { label: "Describe the ring shape", explanation: "Describe the ring blank, its profile and silhouette. Configure materials, stones and engraving separately after the shape preview." },
  material: { label: "Choose a material", explanation: "Use the materials listed for this design. The configurator confirms selection compatibility and availability." },
  gemstone: { label: "Use gemstone settings", explanation: "Use the settings and positions offered for this design. Follow the viewer’s placement feedback before confirming." },
  size: { label: "Confirm size", explanation: "Measure your finger and check the available sizes in the current design. Use the ring size guide if you’re between sizes." },
  package: { label: "Choose personalization", explanation: "Check which engraving and placement options this design supports. The current configuration shows whether Digital Memory is available." },
  ready: { label: "Review your design", explanation: "Check your material, size, stones and personalization in the review. The review screen shows which action is available next." },
};
const localHelp: Record<Kind, readonly HelpAction[]> = {
  discovery: [collections, sizing, { label: "Explore Design Studio", href: "/design" }],
  product: [sizing, { label: "View this ring’s configuration", href: "#finer-details" }, { label: "View warranty and care", href: "#warranty-aftercare" }],
  gate: [designGuide, sizing, collections],
  studio: [designGuide, sizing, memoryGuide],
  purchase: [
    { label: "Check deposit and payment terms", explanation: "Review the amounts and payment schedule shown in your checkout summary before confirming." },
    { label: "Enter delivery and contact details", explanation: "Choose one of the options shown in Checkout and confirm the delivery address and contact details there." },
    { label: "Understand personalization timing", explanation: "Follow the instructions shown for the engraving on your ring. Depending on the configuration, source setup may continue after the first deposit." },
  ],
  profile: [orderStatus, { label: "Open My Memories", href: "/account/memory" }, { label: "Manage privacy requests", href: "/privacy/requests" }],
  order: [orderStatus, { label: "Where to finish personalization", explanation: "Open your order and look for the personalization steps shown for the ring. Follow the instructions for your selected service." }, careGuide],
  memory: [memoryGuide, { label: "How WebAR connects to a Memory",
    explanation: "Follow the scan instructions offered for your eligible ring. If a Memory is protected, use the access steps on its own screen." },
    { label: "Opening a shared Memory", explanation: "Use the invitation you received. If access is protected, follow the instructions from the person who shared it." }],
  care: [careGuide, sizing, orderStatus],
};

export type CompanionMessage = { id: string; text: string } & (
  { mode: "whisper" } | { mode: "invitation"; title: string; action: { label: string; href: string } }
);
const messages = {
  home: { id: "home-welcome", mode: "invitation", title: "Welcome to MEMORA",
    text: "Let’s find something meaningful.", action: collections },
  collections: { id: "collection-style", mode: "whisper", text: "Need help finding your style?" },
  collection: { id: "collection-designs", mode: "whisper", text: "Need help exploring this collection?" },
  gate: { id: "studio-paths", mode: "whisper", text: "Need help choosing a starting point?" },
} as const satisfies Record<string, CompanionMessage>;

export const companionReturn = "I’m here if you have a question.";

export function conciergeRoute(pathname: string): Kind | undefined {
  const path = pathname.replace(/\/$/, "") || "/";
  if (isProductDetailPath(path)) return "product";
  if (path === "/" || /^\/collection(?:\/[^/]+)?$/.test(path)) return "discovery";
  if (path === "/design") return "gate";
  if (/^\/design\/(?!shared$)(?:[^/]+|(?:new|custom|edit)\/[^/]+)$/.test(path)) return "studio";
  if (path === "/cart" || path === "/checkout") return "purchase";
  if (path === "/profile") return "profile";
  if (/^\/orders\/[^/]+(?:\/(?:personalize|delivery))?$/.test(path) ||
      ["/order-status", "/account/orders", "/profile/guest-orders"].includes(path)) return "order";
  if (["/account/memory", "/memory/invitation"].includes(path)) return "memory";
  if (["/sizing", "/account/claims"].includes(path)) return "care";
}

export function conciergeGreeting(pathname: string): CompanionMessage | undefined {
  const path = pathname.replace(/\/$/, "") || "/";
  if (path === "/") return messages.home;
  if (path === "/collection") return messages.collections;
  if (path === "/design") return messages.gate;
  if (conciergeRoute(path) === "discovery") return messages.collection;
}

export function companionHelp(pathname: string, step?: string): readonly HelpAction[] {
  const kind = conciergeRoute(pathname);
  if (!kind) return [];
  if (kind === "studio" && step && Object.hasOwn(studioHelp, step)) return [studioHelp[step], sizing, designGuide];
  if (pathname === "/cart") return [collections, ...localHelp.purchase.slice(0, 2)];
  if (pathname === "/checkout" && step === "details") return [localHelp.purchase[1], localHelp.purchase[0], localHelp.purchase[2]];
  return localHelp[kind];
}

export function conciergeContext(path: string, product?: { id: string; name: string }, step?: string) {
  const kind = conciergeRoute(path);
  const templateId = kind === "product" && product ? consultationId.safeParse(product.id).data : undefined;
  const active = kind ?? "discovery";
  const studioTopics = topics.studio;
  const suggestions = active === "profile" ? topics.order : active === "studio" && step === "gemstone"
    ? [studioTopics[1], studioTopics[2], studioTopics[0]]
    : active === "product" && !templateId ? discovery : topics[active];
  return { label: templateId ? product?.name : kind && contexts[kind], templateId, suggestions };
}
