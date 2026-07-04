import { BlueprintGrid } from "../blueprint-grid";

const capabilities = [
  {
    index: "01",
    title: "Distributed sensing",
    body: "Capacitive probes and micro-climate arrays that distinguish signal from noise across every node in your network.",
  },
  {
    index: "02",
    title: "Edge intelligence",
    body: "On-device inference reduces latency and keeps critical decisions running when connectivity drops.",
  },
  {
    index: "03",
    title: "Operational visibility",
    body: "Unified dashboards surface anomalies before they escalate into downtime or data loss.",
  },
];

export function ProblemSection() {
  return (
    <section className="relative flex min-h-screen items-center bg-cipher-6 px-cipher-5 py-cipher-12 md:px-cipher-11">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-cipher-11 md:grid-cols-2">
        <div>
          <h2 className="cipher-reveal mb-cipher-7 text-[clamp(2rem,6vw,4.3125rem)] leading-cipher-display text-cipher-1">
            <span className="cipher-line-mask">
              <span className="cipher-line-inner block">Infrastructure</span>
            </span>
            <span className="cipher-line-mask">
              <span className="cipher-line-inner block text-cipher-2">without compromise.</span>
            </span>
          </h2>
          <p className="cipher-fade max-w-md text-cipher-base leading-cipher-relaxed text-cipher-2">
            A 5% deviation in environmental telemetry is not a minor fluctuation — it is an early signal. Cipher Digital surfaces it before it becomes operational risk.
          </p>
        </div>

        <div className="cipher-frame relative aspect-[4/3] overflow-hidden cipher-shadow-md">
          <BlueprintGrid showCrosshairs={false} className="opacity-20" />
          <div className="cipher-frame-inner cipher-parallax-layer absolute inset-[-12%] bg-[linear-gradient(160deg,var(--color-cipher-5)_0%,var(--color-cipher-3)_40%,var(--color-cipher-5)_100%)]">
            <div className="absolute inset-cipher-9 cipher-shadow-sm bg-cipher-6/80" />
          </div>
        </div>

        <div className="md:col-span-2">
          <div className="grid gap-cipher-5 md:grid-cols-3">
            {capabilities.map((item) => (
              <article key={item.index} className="capability-card cipher-card p-cipher-7">
                <p className="mb-cipher-4 text-cipher-xs text-cipher-3">{item.index}</p>
                <h3 className="mb-cipher-3 text-cipher-sm leading-cipher-base text-cipher-1">{item.title}</h3>
                <p className="text-cipher-sm leading-cipher-relaxed text-cipher-2">{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
