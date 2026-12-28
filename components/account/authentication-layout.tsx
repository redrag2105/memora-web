import { ArrowLeft } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { MemoraBrandLogo } from "@/components/ui/memora-brand-logo";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import folio from "@/components/ui/folio-controls.module.css";
import { isProductDetailPath } from "@/lib/ui/storefront-navigation";
import { accountDestination, accountEntry } from "@/lib/account-destination";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { accountTextButton } from "./account-form";
import { Skeleton } from "@/components/ui/skeleton";

export const authenticationBackClass = cn(accountTextButton, "shrink-0 items-center gap-2 no-underline underline-offset-4 hover:bg-transparent hover:underline");
export const authenticationFormGap = "grid min-w-0 gap-4 sm:gap-5";

function backTo(destination?: string, entry?: string) {
  const href = accountDestination(destination) ?? accountEntry(entry);
  const path = href?.split("?", 1)[0] ?? "";
  if (href && path === "/cart") return { href, label: "Back to bag" };
  if (href && path === "/checkout") return { href, label: "Back to checkout" };
  if (href && isProductDetailPath(path)) return { href, label: "Back to your ring" };
  if (href && path.startsWith("/collection")) return { href, label: "Back to collection" };
  if (path === "/design" || path.startsWith("/design/")) return { href: "/design", label: "Back to Studio" };
  return { href: href === "/" ? "/" : "/collection", label: "Back to shopping" };
}

export function AuthenticationLayout({ children, destination, entry, backLink }: {
  children: ReactNode; destination?: string; entry?: string; backLink?: ReactNode;
}) {
  const back = backTo(destination, entry);
  return (
    <main className={cn(folio.controls, "flex min-h-dvh flex-col bg-customer-page text-customer-ink")}>
      <header className="relative z-10 flex min-h-(--storefront-header-height) items-center justify-between gap-2 border-b border-customer-border/70 bg-customer-page px-4 sm:px-8 lg:px-12 2xl:min-h-[calc(var(--storefront-header-height)+0.5rem)]">
        <Link href="/" aria-label="Memora home" className={cn(customerUi.focus, "inline-flex min-h-11 items-center rounded-sm")}>
          <MemoraBrandLogo variant="ocean" size="sm" className="origin-left 2xl:scale-[1.18]" decorative />
        </Link>
        {backLink ?? <Link href={back.href} className={authenticationBackClass}><ArrowLeft aria-hidden />{back.label}</Link>}
      </header>
      <div className="grid flex-1 grid-rows-[auto_1fr] lg:grid-cols-[53%_47%] lg:grid-rows-1">
        <aside className="relative isolate flex min-h-32 items-end overflow-hidden bg-(--luminous-ocean) px-5 py-4 text-white sm:min-h-44 sm:p-8 lg:min-h-full lg:p-[clamp(2rem,4.6vw,5.75rem)]">
          {/* This existing 56 KB WebP is already encoded for the storefront. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/showcase/v5-soft-radiance.webp" alt="" fetchPriority="high" width={1536} height={1024}
            className="absolute inset-0 -z-20 size-full object-cover object-[center_47%] lg:object-[75%_center]" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-r from-(--luminous-midnight)/80 via-(--luminous-midnight)/25 to-transparent lg:bg-linear-to-t lg:from-(--luminous-midnight)/90 lg:via-(--luminous-midnight)/0 lg:via-55%" />
          <div className="max-w-full border-l border-(--luminous-solid-gold) pl-3 sm:pl-5 lg:pl-7">
            <p className="font-serif text-[clamp(1.65rem,4.5vw,4.6rem)] leading-[1.04] font-medium tracking-[-0.025em]">More than a ring.<br />A part of you.</p>
            <p className="mt-2 text-[13px] leading-snug font-medium sm:text-base lg:mt-4">Carry the moments that make you, you.</p>
          </div>
        </aside>
        <section aria-labelledby="authentication-title" className="grid min-w-0 items-start justify-items-center px-5 py-7 [--checkout-control:var(--color-customer-elevated)] [--checkout-control-border:color-mix(in_oklab,var(--color-customer-muted)_72%,var(--color-customer-border))] sm:px-8 sm:py-10 lg:items-center lg:py-9 2xl:py-12">
          <div className="w-full max-w-[27.5rem] 2xl:max-w-[29.5rem]">{children}</div>
        </section>
      </div>
    </main>
  );
}

export function AuthenticationScreen({ title, children, ...heading }: Omit<ComponentProps<typeof CustomerPageHeading>, "title" | "children"> & {
  title: string; children?: ReactNode;
}) {
  return (
    <div className="grid min-w-0 gap-6 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1.5 motion-safe:duration-[270ms] motion-safe:ease-(--luminous-ease) sm:gap-7">
      <CustomerPageHeading {...heading} id="authentication-title" tabIndex={-1}
        className="text-[clamp(2.125rem,3.5vw,3.5rem)] leading-[.98] text-balance" descriptionClassName="text-base leading-snug">{title}</CustomerPageHeading>
      {children}
    </div>
  );
}

export function AuthenticationLoading({ destination, entry, backLink, message }: {
  destination?: string; entry?: string; backLink?: ReactNode; message?: string;
}) {
  return <AuthenticationLayout destination={destination} entry={entry} backLink={backLink}>
    <AuthenticationScreen title="My Memora">
      {message ? <p role="status" className="text-sm text-customer-muted">{message}</p> : <div data-loading-region="authentication" className={authenticationFormGap}>
        <span role="status" className="sr-only">Loading My Memora…</span>
        <Skeleton className="h-4 w-42" />
        <Skeleton className="h-12 w-full rounded-[var(--folio-control-radius)]" />
        <Skeleton className="h-12 w-full rounded-[var(--folio-control-radius)]" />
      </div>}
    </AuthenticationScreen>
  </AuthenticationLayout>;
}
