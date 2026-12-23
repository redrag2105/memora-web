"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { buttonVariants } from "@/components/ui/button";
import { SiteFooter } from "@/components/ui/site-footer";
import {
  AboutHero,
  AboutStory,
  AboutMarquee,
  AboutTeam,
  AboutProcess,
  AboutStats,
} from "@/components/about";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export default function AboutPage() {
  return (
    <main className="relative bg-ring-background">
      <AboutHero />
      <AboutStory />
      <AboutMarquee />
      <AboutStats />
      <AboutTeam />
      <AboutProcess />

      <div className={tw.surfaceDark}>
        <section className={tw.sectionPadding}>
          <div className={cn(tw.container, "mx-auto max-w-4xl text-center")}>
            <h2 className={cn(tw.sectionTitle, "text-txt-inverse")}>
              Ready to design your ring?
            </h2>
            <p className={cn("mx-auto mt-6 max-w-2xl text-txt-muted", tw.bodyLg)}>
              Start with the Collection or visit an atelier for the full biometric
              experience.
            </p>
            <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
              <Link
                href="/collection"
                className={buttonVariants({ variant: "editorial-ivory", size: "customer-lg", className: "focus-visible:outline-ring-accent-soft" })}
              >
                View Collection
              </Link>
              <Link
                href="/#atelier"
                className={buttonVariants({ variant: "customer-inverse-secondary", size: "customer-lg" })}
              >
                Find an atelier
              </Link>
            </div>
          </div>
        </section>
        <SiteFooter edge="knockout" darkCurve />
      </div>
    </main>
  );
}
