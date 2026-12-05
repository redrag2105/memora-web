"use client";

import Link from "next/link";
import { RotateCcw, ArrowUpRight, Database, Route } from "lucide-react";
import { toast } from "sonner";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { BRAND, legacyStorageKey } from "@/lib/brand";

const scenarios = [
  {
    phase: "MF-01",
    title: "One or two-ring cart selection",
    body: "Configure one or two rings, choose a package for each, and add them to the cart. Choose the personalization plan at checkout.",
    href: "/design/aurelia-signature",
    cta: "Open Studio",
  },
  {
    phase: "MF-02",
    title: "Customer Orders",
    body: "Review guest Orders saved in this browser after the first deposit, with lifecycle tabs and sample Orders.",
    href: "/order-status",
    cta: "View Orders",
  },
  {
    phase: "MF-04",
    title: "Atelier production",
    body: "See sample Orders waiting for their second deposit or moving through production.",
    href: "/order-status",
    cta: "View Orders",
  },
  {
    phase: "MF-05",
    title: "Shipping and completion",
    body: "See the customer-facing states for packing, shipping, and completed delivery.",
    href: "/order-status",
    cta: "View Orders",
  },
] as const;

export default function DemoPage() {
  const resetPrototype = () => {
    const keys = Array.from(
      { length: window.localStorage.length },
      (_, index) => window.localStorage.key(index),
    ).filter(
      (key): key is string =>
        Boolean(key?.startsWith(`${BRAND.slug}.`)) ||
        Boolean(key?.startsWith(legacyStorageKey(""))),
    );
    keys.forEach((key) => window.localStorage.removeItem(key));
    toast.success("Prototype data reset");
  };

  return (
    <main className="min-h-screen bg-ring-background px-5 py-6 text-ring-primary sm:px-8 lg:px-12">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between rounded-full border border-ring-primary/10 bg-white/65 px-5 py-3 backdrop-blur-xl">
        <Link href="/" aria-label="Memora home">
          <MemoraLogo size="sm" />
        </Link>
        <button
          type="button"
          onClick={resetPrototype}
          className={cn(
            tw.label,
            "inline-flex items-center gap-2 text-shop-muted hover:text-ring-primary",
          )}
        >
          <RotateCcw size={14} />
          Reset local data
        </button>
      </header>

      <section className="mx-auto w-full max-w-6xl py-16 md:py-24">
        <div className="max-w-3xl">
          <p className={cn(tw.label, "text-ring-accent")}>
            Mock-first control room
          </p>
          <h1 className="mt-5 font-serif text-[clamp(3rem,8vw,6.5rem)] leading-[0.9] font-medium">
            New-flow
            <span className="block text-ring-accent italic">prototype</span>
          </h1>
          <p className="mt-7 max-w-2xl font-sans text-base leading-relaxed text-shop-muted md:text-lg">
            This build uses deterministic local catalog, cart, chat, and Order
            data. No backend is required for the scenarios below.
          </p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-2">
          {scenarios.map((scenario) => (
            <article
              key={scenario.phase}
              className="group rounded-3xl border border-ring-primary/10 bg-white/62 p-6 shadow-[0_16px_55px_rgba(10,21,25,0.06)] backdrop-blur-lg"
            >
              <div className="flex items-center justify-between">
                <span className={cn(tw.label, "text-ring-accent")}>
                  {scenario.phase}
                </span>
                {scenario.phase === "MF-01" ? (
                  <Database size={17} />
                ) : (
                  <Route size={17} />
                )}
              </div>
              <h2 className="mt-7 font-serif text-3xl font-medium">
                {scenario.title}
              </h2>
              <p className="mt-3 min-h-16 text-sm leading-relaxed text-shop-muted">
                {scenario.body}
              </p>
              <Link
                href={scenario.href}
                className={cn(
                  tw.btnPrimary,
                  "mt-7 inline-flex items-center gap-2 px-5 py-3",
                )}
              >
                {scenario.cta}
                <ArrowUpRight size={15} />
              </Link>
            </article>
          ))}
        </div>

        <div className="mt-6 rounded-3xl border border-ring-accent/20 bg-ring-accent/8 p-6">
          <p className={cn(tw.label, "text-ring-accent")}>Prototype boundary</p>
          <p className="mt-3 text-sm leading-relaxed text-shop-muted">
            Catalog discovery and MF-01 are interactive, including the handoff
            into an MF-02 Provisional Quote and Deposit gate. Later-flow cards
            expose deterministic lifecycle states; source capture, review,
            production operations, Memory activation, and Claims are the next
            workspaces to implement.
          </p>
        </div>
      </section>
    </main>
  );
}
