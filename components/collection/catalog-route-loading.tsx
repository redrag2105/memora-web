import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

export function CatalogRouteLoading({ page }: { page: "collection" | "piece" | "studio" | "shared" }) {
  const studio = page === "studio";
  const collection = page === "collection";
  const shared = page === "shared";
  return (
    <main
      role="status"
      className="relative min-h-svh bg-ring-background text-ring-primary"
      data-catalog-loading={page}
    >
      <span className="sr-only">
        {studio ? "Loading Ring Studio…" : collection ? "Loading collection…" : shared ? "Loading shared design…" : "Loading ring details…"}
      </span>
      {studio && <header aria-hidden className="grid grid-cols-[1fr_auto_1fr] items-center border-b border-ring-primary/15 px-5 py-4">
        <Skeleton className="h-3 w-12 sm:w-20" />
        <span className="font-serif text-2xl">Memora</span>
        <Skeleton className="h-3 w-12 justify-self-end sm:w-24" />
      </header>}
      {collection ? <section aria-hidden className="bg-linear-to-br from-ring-background-warm via-ring-background to-ring-background-warm">
        <div className="relative mx-auto grid min-h-svh w-full max-w-[94rem] grid-cols-1 items-end gap-10 px-[clamp(1.25rem,5vw,4.5rem)] pt-28 pb-16 md:grid-cols-[minmax(0,1.05fr)_minmax(16rem,0.7fr)] md:items-center md:gap-16 md:pb-20">
          <div className="w-full max-w-[36rem]">
            <Skeleton className="mb-5 h-3 w-40" />
            <Skeleton className="h-[clamp(3rem,8vw,6.4rem)] w-[min(78%,26rem)]" />
            <Skeleton className="mt-6 h-5 w-[min(85%,22rem)]" />
            <Skeleton className="mt-9 h-10 w-32 rounded-full" />
          </div>
          <div className="relative mx-auto aspect-[0.72] w-full max-w-[18rem] rounded-t-full bg-ring-primary/9 md:max-w-[20rem]">
            <div className="absolute inset-0 translate-x-3 translate-y-3 rounded-t-full border border-ring-primary/15" />
          </div>
        </div>
      </section> : studio ? <div aria-hidden className="grid min-h-[calc(100dvh-4rem)] min-[768px]:grid-cols-[minmax(0,1fr)_minmax(21rem,42%)] min-[768px]:max-[1119px]:[@media(min-height:560px)]:grid-rows-[auto_minmax(0,1fr)] min-[1120px]:grid-cols-[clamp(15.25rem,18vw,18rem)_minmax(0,1fr)_clamp(22rem,32vw,29rem)]">
        <div className="col-span-full flex gap-5 overflow-hidden border-b border-ring-primary/15 p-5 min-[1120px]:col-span-1 min-[1120px]:flex-col min-[1120px]:gap-10 min-[1120px]:border-r min-[1120px]:border-b-0 min-[1120px]:py-10">
          {[1, 2, 3, 4, 5].map((step) => <Skeleton key={step} className="h-3 w-16 shrink-0" />)}
        </div>
        <div className="flex min-w-0 flex-col bg-ring-background-warm">
          <div className="grid h-[clamp(10.5rem,27dvh,23rem)] place-items-center min-[768px]:[@media(min-height:560px)]:h-auto min-[768px]:[@media(min-height:560px)]:flex-1">
            <span className="size-[clamp(5rem,15vw,11rem)] rounded-full border-[clamp(.55rem,2vw,1.25rem)] border-ring-primary/8" />
          </div>
          <div className="grid justify-items-center gap-3 px-4 pt-2 pb-4 min-[768px]:pb-7">
            <Skeleton className="h-8 w-3/5 max-w-68" />
            <Skeleton className="h-9 w-35 rounded-full" />
            <Skeleton className="h-8 w-46 max-w-full" />
          </div>
        </div>
        <div className="flex flex-col gap-5 border-t border-ring-primary/15 px-6 py-7 min-[768px]:border-t-0 min-[768px]:border-l">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-8 w-36" />
          <div className="mt-2 space-y-4">
            {[1, 2, 3].map((row) => <Skeleton key={row} className="h-10 w-full" />)}
          </div>
          <Skeleton className="mt-auto h-11 w-full" />
        </div>
      </div> : <section aria-hidden className={cn("mx-auto grid w-full max-w-[100rem] grid-cols-1",
        shared ? "lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]" : "lg:grid-cols-[minmax(0,1.08fr)_minmax(26rem,0.92fr)]")}>
        <div className={cn("relative grid min-h-[23rem] place-items-center bg-linear-to-br from-ring-background via-ring-background-warm to-ring-accent/25",
          shared ? "sm:min-h-[28rem] lg:min-h-[34rem]" : "h-[65svh] lg:h-svh lg:min-h-[28rem]")}>
          <div className="aspect-square w-[min(45%,16rem)] rounded-full border-[clamp(1rem,3vw,2.5rem)] border-ring-primary/8 motion-safe:animate-pulse" />
          <div className="absolute inset-x-4 bottom-5 flex flex-wrap justify-center gap-2 sm:bottom-8">
            {[1, 2, 3, 4, 5].map((slot) => <Skeleton key={slot} className="h-9 w-24 rounded-full" />)}
          </div>
        </div>
        <div className="border-t border-ring-primary/10 px-[clamp(1.5rem,5vw,3.75rem)] pt-10 pb-20 lg:border-t-0 lg:border-l lg:pt-28">
          <Skeleton className="mb-7 h-3 w-36" />
          <Skeleton className="h-[clamp(2.6rem,5.4vw,4.5rem)] w-11/12" />
          <Skeleton className="mt-3 h-[clamp(2.6rem,5.4vw,4.5rem)] w-3/4" />
          <div className="mt-10 border-y border-ring-primary/12 py-6"><Skeleton className="h-3 w-32" /></div>
          <Skeleton className="mt-10 h-4 w-full" />
          <Skeleton className="mt-3 h-4 w-4/5" />
          <div className="mt-11 flex flex-wrap gap-3">
            <Skeleton className="h-12 w-36 rounded-full" />
            <Skeleton className="h-12 w-36 rounded-full" />
          </div>
        </div>
      </section>}
    </main>
  );
}
