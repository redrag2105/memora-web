export const storefrontLinks = {
  home: { href: "/", label: "Home" },
  collection: { href: "/collection", label: "Collection" },
  studio: { href: "/design", label: "Studio" },
  designs: { href: "/account/designs", label: "My Designs" },
  orders: { href: "/orders", label: "Orders" },
  bag: { href: "/cart", label: "Shopping bag" },
  about: { href: "/about", label: "About" },
  account: { href: "/profile", label: "My Memora" },
  memory: { href: "/#memory", label: "Digital Memory" },
  consultation: { href: "/consultation", label: "Ask Memora AI" },
  sizing: { href: "/sizing", label: "Ring size guide" },
  biometricPrivacy: { href: "/privacy/biometrics", label: "Biometric privacy" },
  privacyRequests: { href: "/privacy/requests", label: "Privacy requests" },
} as const;

export const primaryNavigation = [storefrontLinks.collection, storefrontLinks.studio, storefrontLinks.designs,
  storefrontLinks.orders, storefrontLinks.about];
export const menuNavigation = [
  storefrontLinks.home, storefrontLinks.collection, storefrontLinks.studio, storefrontLinks.designs,
  storefrontLinks.orders, storefrontLinks.bag, storefrontLinks.about,
];
export const clientCareLinks = [storefrontLinks.sizing, { ...storefrontLinks.orders, label: "Track an order" }];
export const privacyLinks = [storefrontLinks.biometricPrivacy, storefrontLinks.privacyRequests];

export type StoreContact = { email?: string; phone?: string };
export type StorefrontSupport = StoreContact & { consultation: boolean };

export function storeContactLink({ email, phone }: StoreContact) {
  if (email) return { href: `mailto:${encodeURIComponent(email).replace("%40", "@")}`, label: "Contact Memora" };
  if (phone) return { href: `tel:${phone.replace(/[ ().-]/g, "")}`, label: "Contact Memora" };
}

export function storefrontCareLinks(support: StorefrontSupport, includeConsultation = true) {
  const contact = storeContactLink(support);
  return [
    ...clientCareLinks,
    ...(contact ? [contact] : []),
    ...(support.consultation && includeConsultation ? [storefrontLinks.consultation] : []),
  ];
}
