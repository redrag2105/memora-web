import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function AISection() {
  return (
    <section className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#f7f3ea] via-paper-dark to-[#f5efe4] px-4 py-18 text-center md:py-24">
      <div className="pointer-events-none absolute -top-10 right-[12%] h-44 w-44 rounded-full bg-orchid-main/12 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 left-[10%] h-52 w-52 rounded-full bg-[#4a795f]/10 blur-3xl" />

      <div className="relative max-w-4xl space-y-9">
        <p className="fade-in-up text-xs font-bold tracking-[0.18em] text-[#6a8777] uppercase">
          Orchid Intelligence
        </p>

        <h2 className="reveal-text text-5xl leading-[0.95] font-bold tracking-tight text-[#3d6a55] md:text-8xl">
          Smart Care, <br />
          <span className="font-serif text-orchid-deep italic">Ready to Own.</span>
        </h2>

        <div className="fade-in-up">
          <p className="mx-auto max-w-2xl text-lg leading-relaxed font-medium text-[#3f5d4d] md:text-[1.32rem]">
            OrchidPal combines precision sensing with expert AI guidance so you can care for delicate orchids with confidence and consistency.
          </p>
        </div>

        <div className="fade-in-up mx-auto mt-10 w-full max-w-2xl rounded-[2rem] border border-[#e3d8c7] bg-gradient-to-br from-white/95 to-[#f9f4ea]/92 p-8 text-left shadow-[0_30px_80px_-40px_rgba(20,40,29,0.58),0_14px_32px_-24px_rgba(88,44,77,0.22)] backdrop-blur-sm md:p-10">
          <p className="text-[0.72rem] font-bold tracking-[0.15em] text-orchid-main uppercase">
            Why growers choose OrchidPal
          </p>

          <ul className="mt-5 space-y-3 text-[1.02rem] leading-relaxed font-semibold text-[#314a3d] md:text-lg">
            <li>• Live humidity, temperature, and light intelligence</li>
            <li>• AI recommendations trained on expert orchid routines</li>
            <li>• Seamless remote control through the mobile app</li>
          </ul>

          <div className="mt-9 flex flex-col gap-3 border-t border-[#e7dece] pt-6 sm:flex-row sm:items-center sm:justify-between">
            <Link
              href="/shop"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#16392b] px-7 py-3 text-sm font-semibold tracking-[0.02em] text-white transition-all duration-300 hover:-translate-y-0.5 hover:bg-orchid-deep hover:shadow-lg"
            >
              Explore OrchidPal Kits
              <ArrowRight size={16} />
            </Link>
            <span className="text-sm font-medium text-[#607a6b]">
              Crafted for premium orchid care.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
