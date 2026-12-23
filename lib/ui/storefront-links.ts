export const storefrontLinks = {
  home: { href: "/", label: "Home" },
  collection: { href: "/collection", label: "Collection" },
  studio: { href: "/design", label: "Studio" },
  orders: { href: "/order-status", label: "Orders" },
  bag: { href: "/cart", label: "Shopping bag" },
  about: { href: "/about", label: "About" },
  account: { href: "/profile", label: "My Memora" },
  memory: { href: "/#memory", label: "Digital Memory" },
  consultation: { href: "/consultation", label: "Contact Memora" },
  sizing: { href: "/sizing", label: "Ring size guide" },
  biometricPrivacy: { href: "/privacy/biometrics", label: "Biometric privacy" },
  privacyRequests: { href: "/privacy/requests", label: "Privacy requests" },
} as const;

export const primaryNavigation = [storefrontLinks.collection, storefrontLinks.studio, storefrontLinks.orders, storefrontLinks.about];
export const menuNavigation = [
  storefrontLinks.home, storefrontLinks.collection, storefrontLinks.studio,
  storefrontLinks.orders, storefrontLinks.bag, storefrontLinks.about,
];
export const clientCareLinks = [storefrontLinks.sizing, { ...storefrontLinks.orders, label: "Track an order" }];
export const privacyLinks = [storefrontLinks.biometricPrivacy, storefrontLinks.privacyRequests];
