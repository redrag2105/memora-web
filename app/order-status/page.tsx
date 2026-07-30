import Link from "next/link";
import { ArrowLeft, Check, Clock3, PackageCheck } from "lucide-react";
import { BioringLogo } from "@/components/ui/bioring-logo";
import { buildGuestOrderTimeline } from "@/lib/order-status";
import { lookupOrderByCode } from "@/lib/orders/lookup";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

type OrderStatusPageProps = {
  searchParams: Promise<{
    code?: string | string[];
  }>;
};

export default async function OrderStatusPage({
  searchParams,
}: OrderStatusPageProps) {
  const params = await searchParams;
  const rawCode = Array.isArray(params.code) ? params.code[0] : params.code;

  const lookup = rawCode
    ? await lookupOrderByCode(rawCode)
    : ({ status: "empty" } as const);

  const timeline =
    lookup.status === "found"
      ? buildGuestOrderTimeline(rawCode, lookup.order, "found")
      : lookup.status === "not_walk_in"
        ? buildGuestOrderTimeline(rawCode, lookup.order, "not_walk_in")
        : lookup.status === "error"
          ? buildGuestOrderTimeline(
              rawCode,
              null,
              "error",
              lookup.message,
            )
          : lookup.status === "empty"
            ? buildGuestOrderTimeline(rawCode, null, "empty")
            : buildGuestOrderTimeline(rawCode, null, "not_found");

  const currentItem =
    timeline.currentIndex >= 0
      ? timeline.items[timeline.currentIndex]
      : undefined;
  const completedCount = timeline.items.filter(
    (item) => item.state === "completed",
  ).length;
  const progress =
    timeline.currentIndex >= 0
      ? Math.round(
          ((timeline.currentIndex + 1) / timeline.items.length) * 100,
        )
      : 0;

  const statusTitle =
    timeline.kind === "found"
      ? timeline.currentLabel
      : timeline.kind === "empty"
        ? "Enter an order code"
        : timeline.kind === "error"
          ? "Lookup unavailable"
          : timeline.kind === "not_walk_in"
            ? "Walk-in orders only"
            : "Order not found";

  return (
    <main className="min-h-screen bg-[#f7f1e8] text-ring-primary">
      <section className="relative isolate min-h-screen overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_62%_46%_at_12%_4%,rgba(201,173,122,0.18),transparent_58%),radial-gradient(ellipse_52%_42%_at_96%_16%,rgba(26,51,64,0.12),transparent_62%),linear-gradient(180deg,#f8f2ea_0%,#fbfaf5_52%,#efe7dc_100%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[url('/image/silk-background.webp')] bg-cover bg-center opacity-[0.18] mix-blend-multiply" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[linear-gradient(180deg,rgba(255,253,249,0.86)_0%,rgba(255,253,249,0.42)_58%,rgba(255,253,249,0)_100%)]" />

        <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-7xl flex-col px-5 py-5 sm:px-8 lg:px-10">
          <header className="flex items-center justify-between gap-4 rounded-full border border-ring-primary/10 bg-white/62 px-4 py-3 shadow-[0_18px_48px_rgba(10,21,25,0.08),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-xl">
            <Link
              href="/"
              className={cn(
                tw.label,
                "inline-flex items-center gap-2 text-ring-primary/70 transition-colors hover:text-ring-primary",
              )}
            >
              <ArrowLeft className="size-3.5" strokeWidth={1.7} />
              Back home
            </Link>
            <BioringLogo size="sm" />
          </header>

          <div className="grid flex-1 gap-6 py-8 lg:grid-cols-[minmax(18rem,23rem)_1fr] lg:items-start lg:py-10">
            <aside className="lg:sticky lg:top-8">
              <div className="overflow-hidden rounded-md border border-white/46 bg-white/54 shadow-[0_30px_90px_rgba(10,21,25,0.12),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-2xl">
                <div className="border-b border-ring-primary/8 px-6 pt-6 pb-5 sm:px-7 sm:pt-7">
                  <p className={cn(tw.label, "text-ring-accent/90")}>
                    Walk-in guest tracking
                  </p>
                  <h1 className="mt-5 font-serif text-[clamp(3rem,7vw,5.15rem)] leading-[0.88] font-medium">
                    Order
                    <span className="block text-ring-accent italic">
                      status
                    </span>
                  </h1>
                </div>

                <div className="px-6 py-5 sm:px-7">
                  <dl className="grid gap-4">
                    <div>
                      <dt className="font-sans text-[9px] tracking-[0.28em] text-shop-muted/58 uppercase">
                        Order code
                      </dt>
                      <dd className="mt-2 rounded-full border border-ring-primary/12 bg-[#fbfaf5]/82 px-4 py-2 font-mono text-xs tracking-[0.14em] text-ring-primary/88">
                        {timeline.orderCode || "Not provided"}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-sans text-[9px] tracking-[0.28em] text-shop-muted/58 uppercase">
                        Current status
                      </dt>
                      <dd className="mt-2 rounded-md border border-ring-accent/20 bg-ring-accent/10 px-4 py-3">
                        <span className="block font-serif text-2xl leading-none text-ring-primary">
                          {statusTitle}
                        </span>
                        {timeline.found ? (
                          <span className="mt-2 inline-flex items-center gap-2 text-xs text-shop-muted/88">
                            <Clock3 className="size-3.5 text-ring-accent" />
                            {currentItem?.time || timeline.updatedAtLabel}
                          </span>
                        ) : (
                          <span className="mt-2 block text-xs leading-relaxed text-shop-muted/88">
                            {timeline.message}
                          </span>
                        )}
                      </dd>
                    </div>
                  </dl>

                  {timeline.found && (
                    <div className="mt-6 rounded-md border border-ring-primary/10 bg-[#fbfaf5]/62 p-4">
                      <div className="flex items-end justify-between gap-4">
                        <div>
                          <p className="font-sans text-[9px] tracking-[0.28em] text-shop-muted/68 uppercase">
                            Progress
                          </p>
                          <p className="mt-1 font-serif text-3xl leading-none text-ring-primary">
                            {progress}%
                          </p>
                        </div>
                        <p className="text-right text-xs leading-relaxed text-shop-muted/82">
                          {completedCount} completed
                          <br />
                          {timeline.items.length} total stages
                        </p>
                      </div>
                      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-ring-primary/10">
                        <div
                          className="h-full rounded-full bg-ring-accent"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </aside>

            <section className="overflow-hidden rounded-md border border-white/56 bg-[#fffdf9]/82 text-ring-primary shadow-[0_34px_100px_rgba(10,21,25,0.13),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-2xl">
              <div className="flex items-start justify-between gap-5 border-b border-ring-primary/8 px-5 py-5 max-sm:flex-col sm:px-6 lg:px-7">
                <div>
                  <p className={cn(tw.label, "text-ring-accent")}>
                    Status timeline
                  </p>
                  <h2 className="mt-2 font-serif text-[clamp(2rem,3.5vw,3rem)] leading-none font-medium">
                    Production journey
                  </h2>
                </div>
                <div className="flex items-center gap-2 rounded-full border border-ring-primary/10 bg-white/58 px-4 py-2 text-xs text-shop-muted shadow-[inset_0_1px_0_rgba(255,255,255,0.78)]">
                  <PackageCheck className="size-4 text-ring-accent" />
                  Walk-in customers
                </div>
              </div>

              {!timeline.found ? (
                <div className="px-6 py-16 text-center">
                  <p className="font-serif text-2xl text-ring-primary/70">
                    {timeline.kind === "not_walk_in"
                      ? "Not a walk-in order"
                      : timeline.kind === "error"
                        ? "Could not check status"
                        : timeline.kind === "empty"
                          ? "No order timeline to show"
                          : "Order not found"}
                  </p>
                  <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-shop-muted/80">
                    {timeline.message}
                  </p>
                  <p className="mx-auto mt-4 max-w-md text-xs leading-relaxed text-shop-muted/65">
                    Use the numeric{" "}
                    <span className="font-mono tracking-wider">order_code</span>{" "}
                    printed on your atelier / walk-in receipt (for example{" "}
                    <span className="font-mono">1785240361617506</span>).
                  </p>
                  <Link
                    href="/"
                    className={cn(
                      tw.label,
                      "mt-8 inline-flex text-ring-accent transition-colors hover:text-ring-primary",
                    )}
                  >
                    Back to tracking
                  </Link>
                </div>
              ) : (
                <ol className="px-4 py-3 sm:px-5 lg:px-6">
                  {timeline.items.map((item, index) => {
                    const isCompleted = item.state === "completed";
                    const isCurrent = item.state === "current";
                    const isUpcoming = item.state === "upcoming";

                    return (
                      <li
                        key={item.code}
                        className="grid grid-cols-[1.7rem_1fr] gap-3"
                      >
                        <div className="relative flex justify-center">
                          <span
                            className={cn(
                              "relative z-10 mt-3 grid size-5 place-items-center rounded-full border text-[8px] transition-colors",
                              isCompleted &&
                                "border-ring-accent/72 bg-[#fbfaf5] text-ring-primary shadow-[0_0_0_3px_rgba(201,173,122,0.12)]",
                              isCurrent &&
                                "size-7 border-ring-primary bg-ring-primary text-txt-inverse shadow-[0_0_0_5px_rgba(201,173,122,0.16),0_10px_24px_rgba(10,21,25,0.12)]",
                              isUpcoming &&
                                "border-ring-primary/12 bg-[#fffdf9] text-ring-primary/32",
                            )}
                          >
                            {isCompleted ? (
                              <Check className="size-2.5" strokeWidth={2} />
                            ) : isCurrent ? (
                              <Clock3 className="size-3.5" strokeWidth={1.7} />
                            ) : (
                              index + 1
                            )}
                          </span>
                          {index < timeline.items.length - 1 && (
                            <span
                              className={cn(
                                "absolute top-9 bottom-[-0.5rem] w-px",
                                isCompleted
                                  ? "bg-linear-to-b from-ring-accent/45 via-ring-accent/22 to-ring-accent/10"
                                  : isCurrent
                                    ? "bg-linear-to-b from-ring-primary/26 via-ring-accent/16 to-ring-primary/8"
                                    : "bg-ring-primary/7",
                              )}
                            />
                          )}
                        </div>

                        <div
                          className={cn(
                            "py-1.5",
                            index < timeline.items.length - 1 &&
                              "border-b border-ring-primary/7",
                          )}
                        >
                          <div
                            className={cn(
                              "flex min-h-11 items-center justify-between gap-4 rounded-md px-3 py-2 transition-colors max-sm:flex-col max-sm:items-start max-sm:gap-1.5",
                              isCurrent &&
                                "border border-ring-accent/22 bg-[linear-gradient(90deg,rgba(201,173,122,0.12),rgba(255,255,255,0.36))] shadow-[inset_0_1px_0_rgba(255,255,255,0.78)]",
                            )}
                          >
                            <p
                              className={cn(
                                "font-serif text-[1.32rem] leading-tight font-medium",
                                isUpcoming
                                  ? "text-ring-primary/34"
                                  : "text-ring-primary",
                              )}
                            >
                              {item.label}
                            </p>
                            <time
                              className={cn(
                                "shrink-0 text-right font-sans text-xs leading-relaxed",
                                isUpcoming
                                  ? "text-ring-primary/28"
                                  : "text-shop-muted/78",
                                isCurrent && "text-ring-accent",
                              )}
                            >
                              {item.time}
                            </time>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          </div>
        </div>
      </section>
    </main>
  );
}
