import type { Metadata } from "next";
import { connection } from "next/server";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import {
  Cormorant_Garamond,
  Lato,
  Plus_Jakarta_Sans,
  Geist_Mono,
} from "next/font/google";
import "./globals.css";
import { ConsultationLauncher } from "@/components/account/consultation-launcher";
import { Toaster } from "@/components/ui/sonner";
import { StorefrontFrame } from "@/components/ui/storefront-frame";
import { ScrollManager } from "@/components/scroll-manager";
import { PageTransitionLayer } from "@/components/page-transition-layer";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";
import { isGuestConsultationEnabled } from "@/server/guest/config";

const lato = Lato({
  subsets: ["latin"],
  weight: ["400", "700"],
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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await connection();
  const accountConsultation = isAccountConsultationEnabled();
  const guestConsultation = isGuestConsultationEnabled();
  return (
    <html
      lang="en"
      className={`${lato.variable} ${gretha.variable} ${articulat.variable} ${geistMono.variable}`}
    >
      <body suppressHydrationWarning className="antialiased">
        <ScrollManager />
        <PageTransitionLayer />
        <NuqsAdapter><StorefrontFrame>{children}</StorefrontFrame></NuqsAdapter>
        {accountConsultation || guestConsultation
          ? <ConsultationLauncher accountEnabled={accountConsultation} guestEnabled={guestConsultation} />
          : null}
        <Toaster />
      </body>
    </html>
  );
}
