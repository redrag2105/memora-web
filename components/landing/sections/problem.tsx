import { PlantMorph } from "../plant-morph";

export function ProblemSection() {
  return (
    <section className="relative flex min-h-screen items-center px-6 md:px-20">
      <div className="w-full space-y-12 md:w-1/2">
        <div className="space-y-6">
          <h2 className="reveal-text text-5xl font-bold text-[#4a795f] md:text-7xl">
            Nature is <br />
            <span className="font-serif text-orchid-deep italic">
              unforgiving.
            </span>
          </h2>
        </div>
        <div className="fade-in-up botanic-card relative max-w-2xl overflow-hidden rounded-[30px] border border-[#e4dccc] bg-gradient-to-br from-white via-[#fefcf8] to-[#f7f1e8] p-8 shadow-[0_32px_85px_-34px_rgba(20,40,29,0.55),0_16px_30px_-22px_rgba(88,44,77,0.3)] backdrop-blur-sm md:p-10">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-white/80 to-transparent" />
          <div className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full bg-orchid-main/10 blur-3xl" />

          <div className="relative fade-in-up border-b border-[#ded5c5] pb-6 md:pb-7">
            <span className="inline-flex rounded-full border border-[#ddd1bc] bg-white/75 px-3 py-1 text-[0.68rem] font-bold tracking-[0.16em] text-[#5f7f6b] uppercase">
              Plant Stress Signal
            </span>
            <p className="mt-4 max-w-lg text-lg leading-[1.75] font-bold text-[#2b4336] md:text-[1.33rem]">
              A 5% drop in humidity. A sudden draft. To an Orchid, these are not
              just changes—they are threats. They cannot shout when they are
              thirsty; they simply fade.
            </p>
          </div>

          <div className="relative fade-in-up mt-6 flex items-center gap-6 rounded-2xl border border-[#e2d8c7] bg-[#fdfbf7]/95 p-5 ring-1 ring-[#ebe2d2] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_14px_28px_-22px_rgba(20,40,29,0.55)] md:mt-7 md:gap-8 md:p-6">
            <div className="shrink-0 border-l-2 border-clay pl-4 md:pl-5">
              <PlantMorph />
            </div>
            <div className="max-w-xs text-sm leading-relaxed font-semibold text-[#324b3d] md:text-[0.98rem]">
              <strong className="tracking-[0.015em] text-[#233a2f] uppercase">
                Visual Health Tracking
              </strong>
              <p className="mt-1.5 font-medium text-ink-light/90">
                See your plant&apos;s recovery in real-time through our app
                visualization.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
