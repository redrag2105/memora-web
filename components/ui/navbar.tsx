"use client";

import { MemoraBrandLogo } from "@/components/ui/memora-brand-logo";
import { NotificationInbox } from "@/components/shared/notification-inbox";
import { accountClient, accountSessionChanged, getAccountSessionChannel, readAccountSessionPreview } from "@/lib/account-client";
import { accountSignInHref } from "@/lib/account-destination";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { scrollToPageTop } from "@/components/landing/lenis-scroll-bridge";
import { isProductDetailPath, storefrontNavSection, type NavbarPresentation } from "@/lib/ui/storefront-navigation";
import { menuNavigation, primaryNavigation, storefrontLinks } from "@/lib/ui/storefront-links";
import { useStorefrontMenu } from "./use-storefront-menu";
import { ShoppingBagBadge } from "./shopping-bag-badge";
import styles from "./storefront-navbar.module.css";
import { Menu, PackageSearch, PencilLine, UserRound, X } from "lucide-react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useLayoutEffect, useState } from "react";

async function renewInboxSession() {
  return (await accountClient.recoverSession()).state === "signed-in";
}

export function Navbar({ pathname, presentation, blocked = false, concealed = false }: {
  pathname: string; presentation: NavbarPresentation; blocked?: boolean; concealed?: boolean;
}) {
  const morph = presentation === "editorial";
  const { collection, orders, bag, account, studio, designs } = storefrontLinks;
  const { frameRef, shellRef, panelRef, menuButton, isOpen, isAtTop, panelExpanded, panelReady,
    closeMenu, navigateFromMenu, toggleMenu } = useStorefrontMenu(pathname, morph, blocked);
  const section = storefrontNavSection(pathname);
  const current = (href: string) => section === href ? (pathname === href ? "page" : "location") : undefined;
  const [profile, setProfile] = useState<{ initial: string | null }>();
  const profileInitial = profile?.initial;

  useLayoutEffect(() => {
    let revision = 0;
    const showProfile = (session: Awaited<ReturnType<typeof accountClient.session>>) => {
      setProfile(session.state === "signed-in"
        ? { initial: Array.from(session.account.fullName.trim())[0]?.toUpperCase() ?? "" }
        : { initial: null });
    };
    const preview = readAccountSessionPreview();
    if (preview) showProfile(preview);
    const refresh = () => {
      const requested = ++revision;
      void accountClient.session().then((session) => {
        if (requested !== revision) return;
        showProfile(session);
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
  const accountLabel = profileInitial === null ? "Sign in" : profileInitial === undefined ? "Account" : account.label;

  return (
    <div ref={frameRef} data-storefront-navbar inert={blocked || concealed} data-navbar-presentation={presentation}
      className={cn("pointer-events-none fixed inset-x-0 top-0 z-50 flex h-(--storefront-header-height) items-start justify-center",
        concealed && "invisible", isProductDetailPath(pathname) && styles.productFrame)}>
      <div
        ref={shellRef}
        data-luminous=""
        data-nav-signed-in={typeof profileInitial === "string" || undefined}
        data-nav-session-pending={profileInitial === undefined || undefined}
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
            <MemoraBrandLogo className={styles.homeBrand} decorative />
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
            {primaryNavigation.map(({ href, label }) => <Link key={href} href={href} aria-current={current(href)} className={primaryNavLink}>
              {label}
            </Link>)}
          </nav>

          <div data-nav-actions="" className={cn(styles.actions, "flex h-full shrink-0 items-center gap-0.5 sm:gap-[3px]")}>
            <Link href={studio.href} aria-current={current(studio.href)} aria-label="Design Studio" title="Design Studio"
              className={cn(navAction, styles.studio, "hidden sm:inline-flex")} onNavigate={navigateFromMenu}>
              <PencilLine className={styles.utilityIcon} size={17} strokeWidth={1.6} aria-hidden />
            </Link>
            <Link href={orders.href} aria-current={current(orders.href)} aria-label={orders.label} title={orders.label}
              className={cn(navAction, styles.orders)} onNavigate={navigateFromMenu}>
              <PackageSearch className={styles.utilityIcon} size={17} strokeWidth={1.6} aria-hidden />
            </Link>
            <Link
              href={bag.href}
              aria-current={current(bag.href)}
              title={bag.label}
              className={cn(navAction, "relative")}
              onNavigate={navigateFromMenu}
            >
              <ShoppingBagBadge iconClassName={styles.utilityIcon} />
            </Link>
            {typeof profileInitial === "string" && <NotificationInbox onOpen={closeMenu} renew={renewInboxSession} className={navAction}
              iconClassName={styles.utilityIcon} />}

            <Link
              href={typeof profileInitial === "string" ? account.href : accountSignInHref(undefined, pathname)}
              aria-label={accountLabel}
              aria-current={current(account.href)}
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
              {profileInitial === null && <span className={styles.signInText}>Sign in</span>}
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
            {menuNavigation.map((link) => (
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
                {link.href === studio.href && <Link href={designs.href} prefetch={false}
                  aria-current={current(designs.href)}
                  className="inline-flex min-h-11 items-center font-medium text-txt-inverse/85 underline-offset-4 hover:underline aria-[current]:text-ring-accent focus-visible:outline-2 focus-visible:outline-ring-accent"
                  onNavigate={navigateFromMenu}>{designs.label}</Link>}
              </div>
            ))}
          </div>

          {isHome ? (
            <div data-nav-aside="" className={styles.luminousMenuAside}>
              <picture className={styles.luminousMenuImage}>
                <source media="(min-width: 768px) and (min-height: 540px)" srcSet="/showcase/v4-silk-detail.webp" />
                {/* This local WebP already matches the menu artwork crop. */}
                <img alt="" width={1050} height={700} decoding="async" fetchPriority="low" />
              </picture>
              <Link href="/#capabilities" onNavigate={navigateFromMenu}>Discover the engraving</Link>
            </div>
          ) : <>
          <div data-nav-aside="" className="hidden w-1/3 flex-col justify-between rounded-3xl border border-ring-accent/15 bg-ring-primary/25 p-6 md:flex [@media(max-height:32rem)]:hidden">
            <div className="flex items-start justify-between">
              <div className={cn(tw.label, "text-ring-accent/70")}>
                Featured
              </div>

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
                href={collection.href}
                prefetch={false}
                className="block w-full rounded-full border border-ring-accent/45 bg-txt-inverse/90 px-4 py-3 text-center text-[10px] font-semibold tracking-[0.25em] text-ring-primary uppercase transition-colors hover:bg-txt-inverse focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-accent"
                onNavigate={navigateFromMenu}
              >
                Collection
              </Link>
            </div>
          </div>

          <div data-nav-aside="" className={cn("flex shrink-0 flex-wrap justify-between gap-2 border-t border-ring-accent/15 pt-4 text-txt-inverse/60 md:hidden", tw.label)}>
            <Link href={storefrontLinks.sizing.href} onNavigate={navigateFromMenu}>{storefrontLinks.sizing.label}</Link>
            <Link href={storefrontLinks.privacyRequests.href} onNavigate={navigateFromMenu}>{storefrontLinks.privacyRequests.label}</Link>
          </div>
          </>}
        </nav>
      </div>
    </div>
  );
}

const primaryNavLink = "inline-flex min-h-11 items-center rounded-sm text-[11px] font-semibold tracking-[0.14em] text-txt-inverse/80 uppercase underline-offset-4 transition-colors hover:text-ring-accent aria-[current]:text-ring-accent aria-[current]:underline focus-visible:outline-2 focus-visible:outline-ring-accent";
const navAction = cn(styles.action, "inline-flex h-11 min-w-11 cursor-pointer items-center justify-center whitespace-nowrap rounded-full text-[11px] font-semibold tracking-[0.11em] text-txt-inverse/85 uppercase transition-[color,scale] duration-(--motion-micro) hover:text-ring-accent active:scale-[.985] aria-[current]:text-ring-accent aria-expanded:text-ring-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring-accent motion-reduce:transition-none motion-reduce:active:scale-100");
const menuIconMotion = "transition-[rotate,opacity] duration-200 motion-reduce:transition-none";
