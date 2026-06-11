import { CheckCircle, ArrowRight } from "lucide-react";
import Link from "next/link";

export function ShopSection() {
  return (
    <section className="relative flex min-h-screen items-center justify-center bg-paper">
      <div className="flex w-full max-w-7xl flex-col items-center justify-between px-6 md:flex-row">
        <div className="mb-12 space-y-8 md:mb-0 md:w-1/2">
          <h2 className="reveal-text mb-6 font-serif text-6xl font-bold text-[#4a795f] md:text-8xl">
            Bring nature <br /> into sync.
          </h2>
          <ul className="fade-in-up space-y-6 text-xl font-medium text-ink-light">
            <li className="flex items-center gap-4">
              <CheckCircle size={24} className="text-orchid-main" />{" "}
              Professional-grade IoT Kits
            </li>
            <li className="flex items-center gap-4">
              <CheckCircle size={24} className="text-orchid-main" /> 1-Year AI
              Subscription Included
            </li>
            <li className="flex items-center gap-4">
              <CheckCircle size={24} className="text-orchid-main" /> Expert
              Support & Guidance
            </li>
          </ul>
          <div className="fade-in-up flex gap-4 pt-4">
            <Link href="/shop">
              <button className="flex cursor-pointer items-center gap-2 rounded-xl bg-ink px-12 py-5 font-bold text-paper transition-all hover:bg-orchid-main hover:shadow-xl">
                Explore Kit Collection <ArrowRight size={20} />
              </button>
            </Link>
          </div>
        </div>

        {/* Pricing Card */}
        <div className="fade-in-up relative md:w-1/3">
          <div className="botanic-card relative z-10 border-t-4 border-t-orchid-main p-12 text-center">
            <span className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-orchid-main px-6 py-2 text-xs font-bold tracking-widest text-white shadow-lg">
              FEATURED KIT
            </span>
            <h3 className="mb-2 font-serif text-3xl font-bold text-ink">
              Premium Bundle
            </h3>
            <div className="mb-6 font-serif text-6xl font-light text-orchid-deep">
              $129
            </div>
            <p className="mb-10 text-base font-medium text-ink-light">
              Includes 3 Extra Sensors & Priority Expert Chat
            </p>
            <Link href="/shop">
              <button className="w-full cursor-pointer rounded-lg border-2 border-ink py-4 text-lg font-bold text-ink transition-colors hover:bg-ink hover:text-white">
                View All Kits
              </button>
            </Link>
          </div>

          <div className="absolute top-1/2 left-1/2 -z-10 h-[130%] w-[130%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-clay/30 blur-3xl"></div>
        </div>
      </div>
    </section>
  );
}
