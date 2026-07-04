import { CheckCircle, ArrowRight } from "lucide-react";
import Link from "next/link";

export function ShopSection() {
  return (
    <section className="cta-section relative flex min-h-screen items-center justify-center overflow-hidden bg-cipher-6 px-cipher-5 py-cipher-12">
      <div className="cta-parallax-bg cipher-parallax-layer pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_70%_30%,var(--color-cipher-5)_0%,transparent_55%)]" />

      <div className="relative z-10 flex w-full max-w-6xl flex-col items-center justify-between gap-cipher-11 md:flex-row">
        <div className="space-y-cipher-7 md:w-1/2">
          <h2 className="cipher-reveal text-[clamp(2rem,6vw,4.3125rem)] leading-cipher-display text-cipher-1">
            <span className="cipher-line-mask">
              <span className="cipher-line-inner block">Bring operations</span>
            </span>
            <span className="cipher-line-mask">
              <span className="cipher-line-inner block">into sync.</span>
            </span>
          </h2>
          <ul className="cipher-fade space-y-cipher-5 text-cipher-base text-cipher-2">
            <li className="flex items-center gap-cipher-4">
              <CheckCircle size={20} className="text-cipher-2" />
              Professional-grade IoT kits
            </li>
            <li className="flex items-center gap-cipher-4">
              <CheckCircle size={20} className="text-cipher-2" />
              Enterprise AI subscription included
            </li>
            <li className="flex items-center gap-cipher-4">
              <CheckCircle size={20} className="text-cipher-2" />
              Dedicated implementation support
            </li>
          </ul>
          <div className="cipher-fade pt-cipher-4">
            <Link href="/shop" className="cipher-btn">
              Explore kit collection
              <ArrowRight size={18} />
            </Link>
          </div>
        </div>

        <div className="cipher-fade relative md:w-2/5">
          <div className="cipher-card relative z-10 p-cipher-9 text-center">
            <span className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-cipher cipher-shadow-sm bg-cipher-1 px-cipher-5 py-cipher-2 text-cipher-xs text-cipher-6">
              Featured kit
            </span>
            <h3 className="mb-cipher-2 text-cipher-sm leading-cipher-base text-cipher-1">
              Enterprise bundle
            </h3>
            <div className="mb-cipher-5 text-[clamp(2.5rem,5vw,3.5rem)] leading-cipher-display text-cipher-1">
              $129
            </div>
            <p className="mb-cipher-9 text-cipher-sm text-cipher-2">
              Includes extended sensors and priority support channel.
            </p>
            <Link href="/shop" className="cipher-btn cipher-btn-outline w-full">
              View all kits
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
