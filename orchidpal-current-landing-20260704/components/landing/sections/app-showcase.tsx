import Link from "next/link";
import { Zap, Wifi } from "lucide-react";

const panels = [
  {
    label: "Mobile control",
    title: "Your deployment, pocket-sized.",
    body: "Monitor humidity, light levels, and environmental telemetry from anywhere in the world.",
    uiLabel: "Dashboard UI",
    dark: false,
  },
  {
    label: "Automation",
    title: "If this, then that.",
    body: "Define rules without code. Drag, drop, and deploy corrective workflows instantly.",
    uiLabel: "Automation rules",
    dark: false,
    reverse: true,
  },
  {
    label: "Community",
    title: "Shared intelligence.",
    body: "Deploy care templates from thousands of operators. Applied instantly across your fleet.",
    uiLabel: "Community templates",
    dark: true,
    cta: { label: "Download app", href: "/shop" },
  },
];

export function AppShowcaseSection() {
  return (
    <section className="horizontal-wrapper relative h-screen overflow-hidden bg-cipher-5">
      <div className="flex h-full w-[300%]">
        {panels.map((panel) => (
          <div
            key={panel.title}
            className={`horizontal-panel flex h-full w-screen items-center justify-center gap-cipher-11 px-cipher-5 md:px-cipher-11 ${
              panel.dark ? "bg-cipher-1 text-cipher-4" : "bg-cipher-5 text-cipher-1"
            }`}
          >
            {panel.reverse ? (
              <>
                <div className="cipher-frame relative h-[min(60vh,520px)] w-[min(40vw,350px)] overflow-hidden cipher-shadow-md">
                  <div className="cipher-frame-inner cipher-parallax-layer absolute inset-[-12%] flex items-center justify-center bg-cipher-6 text-cipher-3">
                    {panel.uiLabel}
                  </div>
                </div>
                <PanelCopy panel={panel} />
              </>
            ) : (
              <>
                <PanelCopy panel={panel} />
                <div className="cipher-frame relative h-[min(60vh,520px)] w-[min(40vw,350px)] overflow-hidden cipher-shadow-md">
                  <div className="cipher-frame-inner cipher-parallax-layer absolute inset-[-12%] flex items-center justify-center bg-cipher-6 text-cipher-3">
                    {panel.uiLabel}
                  </div>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function PanelCopy({
  panel,
}: {
  panel: (typeof panels)[number];
}) {
  return (
    <div className="w-full max-w-lg space-y-cipher-5">
      <div className="flex h-cipher-9 w-cipher-9 items-center justify-center rounded-cipher cipher-shadow-sm bg-cipher-2 text-cipher-6">
        {panel.label === "Automation" ? <Zap size={20} /> : <Wifi size={20} />}
      </div>
      <p className="text-cipher-xs text-cipher-3">{panel.label}</p>
      <h2 className="text-[clamp(1.75rem,4vw,3rem)] leading-cipher-display">{panel.title}</h2>
      <p className="text-cipher-base leading-cipher-relaxed text-cipher-2">{panel.body}</p>
      {panel.cta && (
        <Link href={panel.cta.href} className="cipher-btn">
          {panel.cta.label}
        </Link>
      )}
    </div>
  );
}
