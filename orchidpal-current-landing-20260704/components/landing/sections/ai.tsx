export function AISection() {
  return (
    <section className="flex min-h-screen flex-col items-center justify-center bg-cipher-1 px-cipher-5 py-cipher-12 text-center">
      <div className="relative max-w-4xl space-y-cipher-7">
        <h2 className="cipher-reveal text-[clamp(2rem,6vw,4.3125rem)] leading-cipher-display text-cipher-5">
          <span className="cipher-line-mask">
            <span className="cipher-line-inner block">Thinks like an</span>
          </span>
          <span className="cipher-line-mask">
            <span className="cipher-line-inner block text-cipher-3">operations lead.</span>
          </span>
        </h2>
        <p className="cipher-fade mx-auto max-w-2xl text-cipher-base leading-cipher-relaxed text-cipher-3">
          Cipher AI compares live telemetry against thousands of deployment templates. It does not just alert — it recommends the precise corrective action.
        </p>

        <div className="cipher-fade flex w-full justify-center">
          <div className="cipher-card mt-cipher-9 w-full max-w-md p-cipher-7 text-left transition-transform duration-[650ms] ease-[cubic-bezier(0.625,0.05,0,1)] hover:-translate-y-1">
            <div className="mb-cipher-4 flex items-center gap-cipher-3 border-b border-cipher-3/20 pb-cipher-4">
              <div className="h-3 w-3 animate-pulse rounded-full bg-cipher-2" />
              <span className="text-cipher-xs text-cipher-3">Alert ID #9021</span>
            </div>
            <p className="mb-cipher-2 text-cipher-sm leading-cipher-base text-cipher-1">
              Thermal drift detected.
            </p>
            <p className="mb-cipher-6 text-cipher-sm text-cipher-2">
              Temperature above threshold expected within 6 hours.
            </p>
            <div className="inline-block rounded-cipher cipher-shadow-sm px-cipher-4 py-cipher-2 text-cipher-xs text-cipher-2">
              Suggestion: increase cooling cycle by 20%
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
