"use client";

import { MemoraLogo } from "@/components/ui/memora-logo";
import { MemoraBrandLogo } from "@/components/ui/memora-brand-logo";
import { NotificationInbox } from "@/components/shared/notification-inbox";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { preloadStudioCart } from "@/lib/catalog/studio-picker-cart";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { scrollToPageTop } from "@/components/landing/lenis-scroll-bridge";
import { isProductDetailPath, storefrontNavSection, usesLuminousNavbar } from "@/lib/ui/storefront-navigation";
import { useStorefrontMenu } from "./use-storefront-menu";
import { useCartBadge } from "./use-cart-badge";
import styles from "./storefront-navbar.module.css";
import {
  ArrowUpRight,
  Menu,
  PackageSearch,
  ShoppingBag,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useEffect, useState } from "react";

const menuLinks = [
  { label: "Home", href: "/" },
  { label: "Collection", href: "/collection" },
  { label: "Studio", href: "/design" },
  { label: "Orders", href: "/order-status" },
  { label: "Cart", href: "/cart" },
  { label: "About", href: "/about" },
];

async function renewInboxSession() {
  return (await accountClient.recoverSession()).state === "signed-in";
}

export function Navbar({ pathname }: { pathname: string }) {
  const collectionPath = "/collection";
  const ordersPath = "/order-status";
  const cartPath = "/cart";
  const accountPath = "/profile";
  const { frameRef, shellRef, panelRef, menuButton, isOpen, isAtTop, panelExpanded, panelReady,
    closeMenu, navigateFromMenu, toggleMenu } = useStorefrontMenu(pathname);
  const section = storefrontNavSection(pathname);
  const current = (href: string) => section === href ? (pathname === href ? "page" : "location") : undefined;
  const [profile, setProfile] = useState<{ initial: string | null; cartScope?: "guest" | "account" }>();
  const profileInitial = profile?.initial;
  const badgeCount = useCartBadge(profile?.cartScope, pathname);

  useEffect(() => {
    let revision = 0;
    const refresh = () => {
      const requested = ++revision;
      void accountClient.session().then((session) => {
        if (requested !== revision) return;
        setProfile(session.state === "signed-in"
          ? { initial: Array.from(session.account.fullName.trim())[0]?.toUpperCase() ?? "", cartScope: "account" }
          : { initial: null, cartScope: session.state === "signed-out" ? "guest" : undefined });
        if (session.state === "signed-in") void preloadStudioCart().catch(() => undefined);
      }, () => {
        if (requested === revision) setProfile({ initial: null });
      });
    };
    const channel = getAccountSessionChannel();
    const onMessage = ({ data }: MessageEvent<unknown>) => { if (data === accountSessionChanged) refresh(); };
    const onRestore = ({ persisted }: PageTransitionEvent) => { if (persisted) refresh(); };
    channel?.addEventListener("message", onMessage);
    window.addEventListener(accountSessionChanged, refresh);
    window.addEventListener("pageshow", onRestore);
    refresh();
    return () => {
      revision++;
      channel?.removeEventListener("message", onMessage);
      window.removeEventListener(accountSessionChanged, refresh);
      window.removeEventListener("pageshow", onRestore);
    };
  }, []);

  const isFlat = isAtTop && !isOpen && !panelExpanded;
  const isHome = pathname === "/";
  const luminous = usesLuminousNavbar(pathname);
  const accountLabel = profileInitial === null ? "Sign in" : profileInitial === undefined ? "Account" : "Profile";

  return (
    <div ref={frameRef} className={cn("pointer-events-none fixed inset-x-0 top-0 z-50 flex h-16 items-start justify-center",
      isProductDetailPath(pathname) && styles.productFrame)}>
      <div
        ref={shellRef}
        data-luminous={luminous ? "" : undefined}
        data-nav-signed-in={typeof profileInitial === "string" || undefined}
        data-nav-session-pending={luminous && profileInitial === undefined || undefined}
        data-nav-state={isOpen ? "open" : panelExpanded ? "closing" : isFlat ? "flat" : "compact"}
        className={cn(
          styles.shell,
          "pointer-events-auto border border-ring-accent/22 bg-ring-secondary",
        )}
      >
        <header className={cn(styles.header, "relative z-10 flex min-w-0 items-center justify-between gap-1.5 px-3 sm:px-5")}>
          <Link
            href="/"
            data-nav-brand=""
            className="group flex h-full shrink-0 items-center rounded-sm focus-visible:outline-2 focus-visible:outline-ring-accent"
            aria-label="Memora home"
            aria-current={current("/")}
            onNavigate={() => {
              navigateFromMenu();
              if (pathname === "/") requestAnimationFrame(scrollToPageTop);
            }}
          >
            {luminous ? <MemoraBrandLogo className={styles.homeBrand} decorative />
              : <MemoraLogo className="max-[379px]:[&>span:last-child]:hidden" />}
          </Link>

          <nav
            data-nav-primary=""
            className={cn(
              styles.primary,
              "absolute left-1/2 hidden -translate-x-1/2 items-center gap-6 lg:flex xl:gap-8",
            )}
            aria-label="Primary"
            inert={!isFlat}
          >
            <Link
              href={collectionPath}
              aria-current={current(collectionPath)}
              className={primaryNavLink}
            >
              Collection
            </Link>
            <Link href="/design" aria-current={current("/design")} className={primaryNavLink}>Studio</Link>
            <Link
              href={ordersPath}
              aria-current={current(ordersPath)}
              className={primaryNavLink}
            >
              Orders
            </Link>
            <Link
              href="/about"
              aria-current={current("/about")}
              className={primaryNavLink}
            >
              About
            </Link>
          </nav>

          <div data-nav-actions="" className={cn(styles.actions, "flex h-full shrink-0 items-center gap-0.5 sm:gap-[3px]")}>
            <Link href="/design" aria-current={current("/design")} aria-label="Design Studio" title="Design Studio"
              className={cn(navAction, "hidden sm:inline-flex", isFlat && "invisible pointer-events-none")} onNavigate={navigateFromMenu}>
              <Sparkles className={styles.utilityIcon} size={17} strokeWidth={1.6} aria-hidden />
            </Link>
            <Link href={ordersPath} aria-current={current(ordersPath)} aria-label="Orders" title="Orders"
              className={cn(navAction, styles.orders, !luminous && isFlat && "lg:invisible lg:pointer-events-none")} onNavigate={navigateFromMenu}>
              <PackageSearch className={styles.utilityIcon} size={17} strokeWidth={1.6} aria-hidden />
            </Link>
            <Link
              href={cartPath}
              aria-label="Cart"
              aria-current={current(cartPath)}
              title="Cart"
              className={cn(navAction, "relative")}
              onNavigate={navigateFromMenu}
            >
              <ShoppingBag className={styles.utilityIcon} size={17} strokeWidth={1.6} aria-hidden />
              {badgeCount > 0 && <span key={badgeCount} className={styles.cartBadge} aria-hidden>{badgeCount}</span>}
              <span role="status" className="sr-only">{badgeCount > 0 ? `${badgeCount} ${badgeCount === 1 ? "item" : "items"} in cart` : ""}</span>
            </Link>
            {typeof profileInitial === "string" && <NotificationInbox onOpen={closeMenu} renew={renewInboxSession} className={navAction}
              iconClassName={luminous ? styles.utilityIcon : undefined} />}

            <Link
              href={accountPath}
              aria-label={accountLabel}
              aria-current={current(accountPath)}
              title={accountLabel}
              className={cn(navAction, styles.account, typeof profileInitial === "string" && styles.avatar,
                profileInitial === null && "gap-1.5 px-3")}
              onNavigate={navigateFromMenu}
            >
              {typeof profileInitial === "string"
                ? <span aria-hidden className={cn("text-[13px] font-medium", styles.avatarInitial)}>
                  {profileInitial || <UserRound size={16} strokeWidth={1.6} />}
                </span>
                : <UserRound className={styles.utilityIcon} size={17} strokeWidth={1.6} aria-hidden />}
              {profileInitial === null && <span className={luminous ? styles.signInText : undefined}>Sign in</span>}
            </Link>

            <button
              type="button"
              ref={menuButton}
              onClick={toggleMenu}
              aria-label={isOpen ? "Close menu" : "Open menu"}
              aria-controls="storefront-menu"
              aria-expanded={isOpen}
              className={cn(navAction, styles.menuAction, "sm:gap-1.5 sm:px-3")}
            >
              <span className="hidden min-w-9 text-center sm:inline">{isOpen ? "Close" : "Menu"}</span>
              <span aria-hidden className={cn(styles.utilityIcon, "relative grid size-4 place-items-center")}>
                <Menu size={16} strokeWidth={1.6} className={cn(styles.utilityIcon, menuIconMotion, isOpen && "-rotate-45 opacity-0")} />
                <X size={16} strokeWidth={1.6} className={cn(styles.utilityIcon, menuIconMotion, "absolute", !isOpen && "rotate-45 opacity-0")} />
              </span>
            </button>
          </div>
        </header>

        <nav
          id="storefront-menu"
          ref={panelRef}
          aria-label="Store menu"
          data-lenis-prevent=""
          aria-hidden={!isOpen || !panelReady}
          inert={!isOpen || !panelReady}
          className={cn(styles.menu, "flex flex-col gap-6 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6 sm:pb-6 md:flex-row md:gap-8")}
        >
          <div className={cn(styles.menuLinks, "flex flex-1 flex-col gap-2 md:gap-4 md:pl-12")}>
            {menuLinks.map((link) => (
              <div key={link.href} className="overflow-hidden">
                <Link
                  href={link.href}
                  prefetch={false}
                  data-nav-link=""
                  aria-current={current(link.href)}
                  className="block font-serif text-4xl leading-[1.1] text-txt-inverse transition-colors hover:text-ring-accent aria-[current]:text-ring-accent focus-visible:-outline-offset-2 focus-visible:outline-ring-accent md:text-6xl"
                  onNavigate={navigateFromMenu}
                >
                  {link.label}
                </Link>
              </div>
            ))}
          </div>

          {isHome ? (
            <div data-nav-aside="" className={styles.luminousMenuAside}>
              <div className={styles.luminousMenuImage} aria-hidden="true" />
              <Link href="/#capabilities" onNavigate={navigateFromMenu}>Discover the engraving <ArrowUpRight size={16} aria-hidden /></Link>
            </div>
          ) : <>
          <div data-nav-aside="" className="hidden w-1/3 flex-col justify-between rounded-3xl border border-ring-accent/15 bg-ring-primary/25 p-6 md:flex [@media(max-height:32rem)]:hidden">
            <div className="flex items-start justify-between">
              <div className={cn(tw.label, "text-ring-accent/70")}>
                Featured
              </div>
              <ArrowUpRight size={20} className="text-ring-accent/50" />
            </div>
            <div className={cn(styles.featuredCenter, "flex flex-1 items-center justify-center py-8")}>
              <div className="text-center font-serif text-2xl leading-tight text-txt-inverse">
                Fingerprint
                <span className="mt-1 block text-sm text-ring-accent italic">
                  Collection
                </span>
              </div>
            </div>
            <div>
              <p className={cn("mb-4 text-txt-inverse/55", tw.bodySm)}>
                Personal engraving — voice and touch preserved in gold.
              </p>
              <Link
                href={collectionPath}
                prefetch={false}
                className="block w-full rounded-full border border-ring-accent/45 bg-txt-inverse/90 px-4 py-3 text-center text-[10px] font-semibold tracking-[0.25em] text-ring-primary uppercase transition-colors hover:bg-txt-inverse focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-accent"
                onNavigate={navigateFromMenu}
              >
                Collection
              </Link>
            </div>
          </div>

          <div data-nav-aside="" className={cn("flex shrink-0 flex-wrap justify-between gap-2 border-t border-ring-accent/15 pt-4 text-txt-inverse/60 md:hidden", tw.label)}>
            <span>Instagram</span>
            <span>Pinterest</span>
            <span>Contact</span>
          </div>
          </>}
        </nav>
      </div>
    </div>
  );
}

const primaryNavLink = "inline-flex min-h-11 items-center rounded-sm text-[11px] font-semibold tracking-[0.14em] text-txt-inverse/80 uppercase transition-colors hover:text-ring-accent aria-[current]:text-ring-accent focus-visible:outline-2 focus-visible:outline-ring-accent";
const navAction = cn(styles.action, "inline-flex h-11 min-w-11 cursor-pointer items-center justify-center whitespace-nowrap rounded-full text-[11px] font-semibold tracking-[0.11em] text-txt-inverse/85 uppercase transition-[color,scale] duration-(--motion-micro) hover:text-ring-accent active:scale-[.985] aria-[current]:text-ring-accent aria-expanded:text-ring-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring-accent motion-reduce:transition-none motion-reduce:active:scale-100");
const menuIconMotion = "transition-[rotate,opacity] duration-200 motion-reduce:transition-none";
