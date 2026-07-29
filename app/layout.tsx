import type { Metadata } from "next";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Cormorant_Garamond, Lato, Plus_Jakarta_Sans, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AiChatWidget } from "@/components/ai";
import { ApiBaseScript } from "@/components/api-base-script";
import { Toaster } from "@/components/ui/sonner";
import { ScrollManager } from "@/components/scroll-manager";
import { PageTransitionLayer } from "@/components/page-transition-layer";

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
  title: "BioRing — Personalized Rings",
  description:
    "O2O jewelry platform. Design your ring online, complete biometrics at the atelier, and unlock a private memory card with every piece.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${lato.variable} ${gretha.variable} ${articulat.variable} ${geistMono.variable}`}
    >
      <body suppressHydrationWarning className="antialiased">
        <ApiBaseScript />
        <ScrollManager />
        <PageTransitionLayer />
        <NuqsAdapter>{children}</NuqsAdapter>
        <AiChatWidget />
        <Toaster />
      </body>
    </html>
  );
}
