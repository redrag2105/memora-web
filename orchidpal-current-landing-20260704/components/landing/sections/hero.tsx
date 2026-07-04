import { BlueprintGrid } from "../blueprint-grid";

export function HeroSection() {
  const headline = ["Built", "for", "hyperscale"];

  const editorialBlocks = [
    {
      label: "01 / Architecture",
      body: "Edge compute and sensor arrays engineered for zero-latency telemetry across distributed deployments.",
    },
    {
      label: "02 / Resilience",
      body: "Industrial enclosures with redundant mesh networking built for mission-critical monitoring at scale.",
    },
    {
      label: "03 / Intelligence",
      body: "Diagnostics layer that interprets environmental shifts before they become operational risk.",
    },
  ];

  return (
    <section className="hero-cinematic relative bg-cipher-1 text-cipher-4">
      <BlueprintGrid className="z-0" />

      <div className="hero-pin-wrapper relative z-10 flex min-h-screen flex-col">
        <div
          className="hero-mech-panel cipher-parallax-layer pointer-events-none absolute top-1/2 left-1/2 z-0 h-[min(72vw,600px)] w-[min(72vw,600px)] -translate-x-1/2 -translate-y-1/2"
          aria-hidden
        >
          <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_35%_30%,var(--color-cipher-2)_0%,var(--color-cipher-1)_50%,#0a0b0c_100%)]" />
          <div className="absolute inset-[14%] rounded-full cipher-shadow-sm opacity-60" />
          <div className="absolute inset-[26%] rounded-full cipher-shadow-md opacity-40" />
          <svg
            viewBox="0 0 200 200"
            className="absolute inset-[20%] animate-spin opacity-25 [animation-duration:120s]"
          >
            <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" strokeWidth="0.5" strokeDasharray="4 8" className="text-cipher-3" />
            <circle cx="100" cy="100" r="60" fill="none" stroke="currentColor" strokeWidth="0.5" className="text-cipher-3/60" />
            {[0, 45, 90, 135].map((deg) => (
              <line key={deg} x1="100" y1="100" x2="100" y2="20" stroke="currentColor" strokeWidth="0.5" className="text-cipher-3/30" transform={`rotate(${deg} 100 100)`} />
            ))}
          </svg>
          <div className="absolute inset-[38%] rounded-full bg-[radial-gradient(circle_at_50%_40%,var(--color-cipher-2)_0%,var(--color-cipher-1)_70%)]" />
        </div>

        <div className="relative z-20 flex min-h-[calc(100vh-4rem)] flex-1 items-center justify-center px-cipher-5 pt-cipher-12 pb-cipher-11">
          <div className="hero-headline relative z-10 w-full max-w-5xl text-center">
            <p className="hero-eyebrow mb-cipher-7 text-cipher-xs leading-cipher-tight text-cipher-3">
              Cipher Digital · Industrial IoT
            </p>

            <h1 className="text-[clamp(2.5rem,9vw,4.3125rem)] leading-cipher-display font-normal tracking-[-0.03em] text-cipher-5">
              {headline.map((word, i) => (
                <span key={word} className="cipher-line-mask">
                  <span
                    className={`hero-word-line cipher-line-inner ${
                      i === 1 ? "text-[0.35em] text-cipher-3" : i === 2 ? "text-cipher-4" : ""
                    }`}
                  >
                    {word}
                  </span>
                </span>
              ))}
            </h1>

            <p className="hero-scroll-hint mt-cipher-9 text-cipher-xs text-cipher-3">
              Scroll to explore
            </p>
          </div>

          <div className="hero-editorial absolute inset-x-0 top-1/2 z-20 mx-auto grid w-full max-w-6xl -translate-y-1/2 grid-cols-1 items-center gap-cipher-9 px-cipher-5 opacity-0 md:grid-cols-2 md:px-cipher-11">
            <div className="relative aspect-square w-full max-w-md justify-self-center cipher-shadow-md bg-cipher-1 p-cipher-7 md:justify-self-start">
              <BlueprintGrid showCrosshairs className="opacity-50" />
              <svg viewBox="0 0 320 320" className="relative z-10 h-full w-full" fill="none">
                <rect x="40" y="40" width="240" height="240" className="hero-wireframe-line stroke-cipher-3/40" strokeWidth="0.75" strokeDasharray="100" />
                <rect x="80" y="80" width="160" height="160" className="hero-wireframe-line stroke-cipher-3/60" strokeWidth="0.75" strokeDasharray="100" />
                <line x1="40" y1="160" x2="280" y2="160" className="hero-wireframe-line stroke-cipher-3/30" strokeWidth="0.5" strokeDasharray="100" />
                <line x1="160" y1="40" x2="160" y2="280" className="hero-wireframe-line stroke-cipher-3/30" strokeWidth="0.5" strokeDasharray="100" />
                <circle cx="160" cy="160" r="5" className="fill-cipher-3" />
              </svg>
              <span className="absolute right-cipher-4 bottom-cipher-4 z-10 text-cipher-xs text-cipher-3">
                Frame A-01
              </span>
            </div>

            <div className="space-y-cipher-9">
              {editorialBlocks.map((block) => (
                <div key={block.label} className="hero-text-block border-l border-cipher-3/40 pl-cipher-5">
                  <p className="mb-cipher-2 text-cipher-xs text-cipher-3">{block.label}</p>
                  <p className="text-cipher-base leading-cipher-relaxed text-cipher-4">{block.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="hero-image-frame relative z-10 mx-auto w-full max-w-6xl px-cipher-5 pb-cipher-12 md:px-cipher-11">
        <div className="cipher-frame relative overflow-hidden cipher-shadow-md bg-cipher-1">
          <BlueprintGrid showCrosshairs={false} className="opacity-30" />
          <span className="absolute top-cipher-4 left-cipher-4 z-20 text-cipher-xs text-cipher-3">
            Deployment view
          </span>
          <div className="relative aspect-video w-full overflow-hidden">
            <div className="hero-image-inner cipher-parallax-layer absolute inset-[-15%]">
              <div className="h-full w-full bg-[linear-gradient(135deg,var(--color-cipher-1)_0%,var(--color-cipher-2)_50%,var(--color-cipher-1)_100%)]">
                <div
                  className="absolute inset-0 opacity-30"
                  style={{
                    backgroundImage: `linear-gradient(to right, color-mix(in srgb, var(--color-cipher-3) 10%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--color-cipher-3) 10%, transparent) 1px, transparent 1px)`,
                    backgroundSize: "48px 48px",
                  }}
                />
                <div className="absolute top-1/2 left-1/2 h-[42%] w-[58%] -translate-x-1/2 -translate-y-1/2 cipher-shadow-md bg-cipher-2/20" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-cipher-12 bg-gradient-to-t from-cipher-6 to-transparent" />
    </section>
  );
}
