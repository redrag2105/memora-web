import type { Metadata } from "next";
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

// Home reloads start at the campaign, including when the current URL has a section hash.
const restoreHomeOnReload = `
  if (location.pathname === "/" &&
      performance.getEntriesByType("navigation")[0]?.type === "reload") {
    if (location.hash) history.replaceState(history.state, "", location.pathname + location.search);
    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";
    const atHome = () => location.pathname === "/" && !location.hash;
    const reset = () => {
      if (atHome()) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    };
    window.__memoraHomeReload = previous;
    reset();
    document.addEventListener("DOMContentLoaded", reset, { once: true });
    window.addEventListener("pageshow", (event) => {
      if (event.persisted || window.__memoraHomeReload === undefined) return;
      reset();
      requestAnimationFrame(() => {
        if (window.__memoraHomeReload === undefined) return;
        reset();
        history.scrollRestoration = previous;
        delete window.__memoraHomeReload;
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
  const seasonalWindow = process.env.MEMORA_LUNAR_EDITORIAL === "true"
    ? lunarWindow(process.env.MEMORA_LUNAR_START, process.env.MEMORA_LUNAR_END) : null;
  return (
    <html
      lang="en"
      className={`${sans.variable} ${gretha.variable} ${articulat.variable} ${geistMono.variable}`}
    >
      <head><script dangerouslySetInnerHTML={{ __html: restoreHomeOnReload }} /></head>
      <body suppressHydrationWarning className="antialiased">
        <MarketingScrollProvider><NavigationFeedbackProvider>
          <NuqsAdapter><LunarCampaignProvider window={seasonalWindow} now={seasonalWindow ? requestTime : 0}
            allowPreview={process.env.NODE_ENV === "development"}>
            <StorefrontFrame>{children}</StorefrontFrame>
          </LunarCampaignProvider></NuqsAdapter>
          {accountConsultation || guestConsultation
            ? <ConsultationLauncher accountEnabled={accountConsultation} guestEnabled={guestConsultation} />
            : null}
        </NavigationFeedbackProvider></MarketingScrollProvider>
        <Toaster />
      </body>
    </html>
  );
}
