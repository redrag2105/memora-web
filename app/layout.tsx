import type { Metadata } from "next";
import { EscapeFocus } from "@/components/ui/escape-focus";
import { connection } from "next/server";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import {
  Cormorant_Garamond,
  Plus_Jakarta_Sans,
  Geist_Mono,
} from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { ConsultationLauncher } from "@/components/account/consultation-launcher";
import { StorefrontSupportProvider } from "@/components/ui/storefront-support";
import { readStoreContact } from "@/server/catalog/store-contact";
import { Toaster } from "@/components/ui/sonner";
import { StorefrontFrame } from "@/components/ui/storefront-frame";
import { NavigationFeedbackProvider } from "@/components/page-transition-layer";
import { MarketingScrollProvider } from "@/components/shared/marketing-scroll-provider";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";
import { isGuestConsultationEnabled } from "@/server/guest/config";
import { LunarCampaignProvider } from "@/components/ui/lunar-campaign";
import { lunarWindow } from "@/lib/ui/lunar-campaign";

// The Lato files served by Google Fonts omit several Vietnamese letters.
const sans = localFont({
  src: [
    { path: "./fonts/memora-sans-regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/memora-sans-bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-lato",
  display: "swap",
});

const gretha = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-gretha",
  display: "swap",
});

const articulat = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-articulat",
  weight: ["400"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Memora — Personalized Rings",
  description:
    "Explore Memora rings and learn how Fingerprint and SoundWave personalization preserve a memory.",
};

// Preserve explicit anchors on inner pages. Home reloads start at the campaign.
const placeReloadedDocument = `
  if (/^\\/collection\\/?$/.test(location.pathname) &&
      (location.hash || performance.getEntriesByType("navigation")[0]?.type === "back_forward")) {
    document.documentElement.setAttribute("data-skip-collection-entrance", "");
  }
  if (performance.getEntriesByType("navigation")[0]?.type === "reload" &&
      (!location.hash || location.pathname === "/")) {
    const state = history.state;
    if (state) {
      const next = { ...state };
      for (const key of ["memoraScrollEntry", "collectionBrowsing", "anthologyAnchor", "ordersScroll", "ordersFocus", "orderTaskScroll"]) delete next[key];
      history.replaceState(next, "", location.pathname + location.search);
    } else if (location.hash) {
      history.replaceState(state, "", location.pathname + location.search);
    }
    const href = location.href;
    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";
    const reset = () => {
      if (location.href === href) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    };
    reset();
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) {
        history.scrollRestoration = previous;
        return;
      }
      requestAnimationFrame(() => {
        reset();
        history.scrollRestoration = previous;
      });
    }, { once: true });
  }
`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const requestTime = await connection().then(Date.now);
  const accountConsultation = isAccountConsultationEnabled();
  const guestConsultation = isGuestConsultationEnabled();
  const support = { ...readStoreContact(), consultation: accountConsultation || guestConsultation };
  const seasonalWindow = process.env.MEMORA_LUNAR_EDITORIAL === "true"
    ? lunarWindow(process.env.MEMORA_LUNAR_START, process.env.MEMORA_LUNAR_END) : null;
  return (
    <html suppressHydrationWarning
      lang="en"
      className={`${sans.variable} ${gretha.variable} ${articulat.variable} ${geistMono.variable}`}
    >
      <head><script dangerouslySetInnerHTML={{ __html: placeReloadedDocument }} /></head>
      <body suppressHydrationWarning className="antialiased">
        <EscapeFocus />
        <MarketingScrollProvider><NavigationFeedbackProvider><StorefrontSupportProvider support={support}>
          <NuqsAdapter><LunarCampaignProvider window={seasonalWindow} now={seasonalWindow ? requestTime : 0}
            allowPreview={process.env.NODE_ENV === "development"}>
            <ConsultationLauncher accountEnabled={accountConsultation} guestEnabled={guestConsultation}>
              <StorefrontFrame accountConsultationEnabled={accountConsultation}>{children}</StorefrontFrame>
            </ConsultationLauncher>
          </LunarCampaignProvider></NuqsAdapter>
        </StorefrontSupportProvider></NavigationFeedbackProvider></MarketingScrollProvider>
        <Toaster />
      </body>
    </html>
  );
}
