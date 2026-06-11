import { ArrowRight } from "lucide-react";

export function HeroSection() {
  return (
    <section className="flex h-screen flex-col items-center justify-center px-6 text-center">
      <div className="max-w-5xl space-y-8 rounded-[3rem] border border-white/20 bg-paper/30 p-12 shadow-xl backdrop-blur-md">
        <h1 className="reveal-text text-6xl leading-[0.9] font-bold tracking-tight text-[#4a795f] md:text-[8rem]">
          The Orchid <br />
          <span className="font-serif text-orchid-main italic">Whisperer.</span>
        </h1>
        <div className="fade-in-up">
          <p className="mx-auto max-w-lg font-sans text-xl leading-relaxed font-medium text-ink/80 md:text-2xl">
            Listen to the silent language of your flora. An expert system
            designed for the most delicate living things.
          </p>
          <div className="flex justify-center gap-4 pt-8">
            <button className="flex cursor-pointer items-center gap-2 rounded-full bg-ink px-10 py-4 text-lg font-semibold text-paper transition-all duration-300 hover:bg-orchid-main hover:shadow-lg">
              Begin Journey <ArrowRight size={20} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
