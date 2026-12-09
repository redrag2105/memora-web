"use client";

import { subscribeScroll } from "@/components/landing/lenis-scroll-bridge";
import { CollectionLinkProgress } from "@/components/collection/collection-link-progress";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { storefrontNavSection } from "@/lib/ui/storefront-navigation";
import { useStorefrontMenu } from "./use-storefront-menu";
import {
  ArrowRight,
  ArrowUpRight,
  Menu,
  PackageSearch,
  ShoppingBag,
  UserRound,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

const SCROLL_TOP_THRESHOLD = 40;

const menuLinks = [
  { label: "Home", href: "/" },
  { label: "Collection", href: "/collection" },
  { label: "Orders", href: "/order-status" },
  { label: "Cart", href: "/cart" },
  { label: "About", href: "/about" },
];

export function Navbar({ pathname }: { pathname: string }) {
  const collectionPath = "/collection";
  const ordersPath = "/order-status";
  const cartPath = "/cart";
  const accountPath = "/profile";
  const { containerRef, contentRef, menuButton, isOpen, closeMenu, toggleMenu } = useStorefrontMenu(pathname);
  const section = storefrontNavSection(pathname);
  const current = (href: string) => section === href ? (pathname === href ? "page" : "location") : undefined;
  const [isAtTop, setIsAtTop] = useState(true);
  const isAtTopRef = useRef(true);

  useEffect(() => {
    return subscribeScroll((scrollY) => {
      const nextIsAtTop = scrollY < SCROLL_TOP_THRESHOLD;
      if (nextIsAtTop === isAtTopRef.current) return;
      isAtTopRef.current = nextIsAtTop;
      setIsAtTop(nextIsAtTop);
    });
  }, []);


  const isFlat = isAtTop && !isOpen;
  const isCompact = !isFlat && !isOpen;

  return (
    <div
      className={cn(
        "pointer-events-none fixed left-0 z-50 flex w-full justify-center",
        "transition-[top,padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
        isFlat ? "top-0 px-0" : "top-3 px-3 sm:top-4 sm:px-4",
      )}
    >
      <div
        ref={containerRef}
        data-nav-state={isOpen ? "open" : isFlat ? "flat" : "compact"}
        className={cn(
          "pointer-events-auto flex origin-top flex-col overscroll-contain",
          "transition-[width,height,border-radius,background-color,box-shadow,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          isFlat
            ? "h-16 w-full max-w-none rounded-none border-b border-ring-accent/15 bg-ring-secondary shadow-none"
            : isOpen
              ? "h-16 w-full max-w-none rounded-[28px] border border-ring-accent/25 bg-ring-secondary shadow-2xl shadow-black/40"
              : "h-12 w-[min(100%,24rem)] rounded-full border border-ring-accent/28 bg-ring-secondary shadow-[0_10px_40px_rgba(0,0,0,0.32)]",
        )}
        onWheel={(e) => isOpen && e.stopPropagation()}
        onTouchMove={(e) => isOpen && e.stopPropagation()}
      >
        <header
          className={cn(
            "flex w-full shrink-0 items-center justify-between gap-1.5 sm:gap-3",
            isCompact ? "h-12 px-2.5 sm:px-4" : "h-16 px-3 sm:px-6",
          )}
        >
          <Link
            href="/"
            className="group flex h-full shrink-0 items-center rounded-sm focus-visible:outline-2 focus-visible:outline-ring-accent"
            aria-label="Memora home"
            aria-current={current("/")}
            onClick={() => {
              window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "instant" : "smooth" });

              if (isOpen) {
                closeMenu();
              }
            }}
          >
            <MemoraLogo
              size={isCompact ? "sm" : "md"}
              showWordmark={isCompact ? "responsive" : true}
              className="max-[359px]:[&>span:last-child]:hidden"
            />
          </Link>

          <nav
            className={cn(
              "items-center gap-7",
              isFlat ? "hidden md:flex" : "hidden",
            )}
            aria-label="Primary"
          >
            <Link
              href={collectionPath}
              aria-current={current(collectionPath)}
              className={primaryNavLink}
            >
              Collection <CollectionLinkProgress className="absolute -right-[1.15rem]" />
            </Link>
            <Link
              href={ordersPath}
              aria-current={current(ordersPath)}
              className={primaryNavLink}
            >
              Orders <CollectionLinkProgress className="absolute -right-[1.15rem]" />
            </Link>
            <Link
              href="/about"
              aria-current={current("/about")}
              className={primaryNavLink}
            >
              About <CollectionLinkProgress className="absolute -right-[1.15rem]" />
            </Link>
          </nav>

          <div className="flex h-full shrink-0 items-center gap-0.5 sm:gap-1.5">
            <Link href={ordersPath} aria-current={current(ordersPath)} aria-label="Orders" title="Orders"
              className={cn(navIcon, isFlat && "md:hidden")} onClick={closeMenu}>
              <PackageSearch size={17} aria-hidden />
            </Link>
            <Link
              href={cartPath}
              aria-label="Cart"
              aria-current={current(cartPath)}
              title="Cart"
              className={navIcon}
              onClick={closeMenu}
            >
              <ShoppingBag size={isCompact ? 14 : 15} strokeWidth={1.7} />
            </Link>

            <div className="group/account relative flex h-full items-center">
              <Link
                href={accountPath}
                aria-label="Open My Memora"
                aria-current={current(accountPath)}
                title="My Memora"
                className={navIcon}
                onClick={closeMenu}
              >
                <UserRound size={isCompact ? 14 : 15} strokeWidth={1.7} />
              </Link>

              <div className="pointer-events-none invisible absolute top-full right-0 z-[80] w-64 max-w-[calc(100vw-3.5rem)] translate-y-1 pt-2 opacity-0 transition-[opacity,translate,visibility] duration-200 group-focus-within/account:pointer-events-auto group-focus-within/account:visible group-focus-within/account:translate-y-0 group-focus-within/account:opacity-100 group-hover/account:pointer-events-auto group-hover/account:visible group-hover/account:translate-y-0 group-hover/account:opacity-100 motion-reduce:transition-none">
                <div className="overflow-hidden rounded-2xl border border-ring-accent/22 bg-ring-secondary/96 p-2 text-txt-inverse shadow-[0_22px_60px_rgba(0,0,0,0.35)] backdrop-blur-2xl">
                  <div className="border-b border-ring-accent/12 px-3 py-3">
                    <p className="truncate font-serif text-lg text-txt-inverse">
                      My Memora
                    </p>
                    <p className="mt-1 truncate font-sans text-[10px] text-txt-inverse/48">
                      Your account and orders
                    </p>
                  </div>
                  <div className="py-1">
                    <QuickAccountLink
                      href={accountPath}
                      icon={<UserRound size={15} />}
                      label="My details"
                    />
                    <QuickAccountLink
                      href={ordersPath}
                      icon={<PackageSearch size={15} />}
                      label="Orders"
                    />
                    <QuickAccountLink
                      href={cartPath}
                      icon={<ShoppingBag size={15} />}
                      label="Cart"
                    />
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              ref={menuButton}
              onClick={toggleMenu}
              aria-label={isOpen ? "Close menu" : "Open menu"}
              aria-controls="storefront-menu"
              aria-expanded={isOpen}
              className={navIcon}
            >
              {isOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
          </div>
        </header>

        <nav
          id="storefront-menu"
          aria-label="Store menu"
          data-lenis-prevent=""
          ref={contentRef}
          aria-hidden={!isOpen}
          inert={!isOpen}
          className="invisible flex min-h-0 w-full flex-1 flex-col gap-8 overflow-y-auto px-6 pb-6 md:flex-row"
        >
          <div className="flex flex-1 flex-col justify-center gap-2 md:gap-4 md:pl-12">
            {menuLinks.map((link) => (
              <div key={link.href} className="overflow-hidden">
                <Link
                  href={link.href}
                  aria-current={current(link.href)}
                  className="nav-link-item block font-serif text-4xl leading-[1.1] text-txt-inverse transition-colors duration-300 hover:text-ring-accent aria-[current]:text-ring-accent md:text-6xl"
                  onClick={closeMenu}
                >
                  <span className="inline-flex items-center gap-3">{link.label}<CollectionLinkProgress /></span>
                </Link>
              </div>
            ))}
          </div>

          <div className="nav-sidebar hidden h-full w-1/3 flex-col justify-between rounded-3xl border border-ring-accent/15 bg-ring-primary/25 p-6 md:flex">
            <div className="flex items-start justify-between">
              <div className={cn(tw.label, "text-ring-accent/70")}>
                Featured
              </div>
              <ArrowUpRight size={20} className="text-ring-accent/50" />
            </div>
            <div className="relative flex flex-1 items-center justify-center py-8">
              <div className="h-32 w-32 rounded-full bg-ring-accent/15 blur-2xl" />
              <div className="absolute z-10 text-center font-serif text-2xl leading-tight text-txt-inverse">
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
                className={cn(tw.btnPrimary, "block w-full py-3 text-center")}
                onClick={closeMenu}
              >
                Collection
              </Link>
            </div>
          </div>

          <div
            className={cn(
              "nav-mobile-footer flex shrink-0 justify-between border-t border-ring-accent/15 pt-4 text-txt-inverse/40 md:hidden",
              tw.label,
            )}
          >
            <span>Instagram</span>
            <span>Pinterest</span>
            <span>Contact</span>
          </div>
        </nav>
      </div>
    </div>
  );
}

const primaryNavLink = "relative inline-flex min-h-11 items-center rounded-sm text-[11px] font-semibold tracking-[0.14em] text-txt-inverse/80 uppercase transition-colors hover:text-ring-accent aria-[current]:text-ring-accent focus-visible:outline-2 focus-visible:outline-ring-accent";
const navIcon = "grid size-11 cursor-pointer place-items-center rounded-full text-txt-inverse/80 transition-colors hover:bg-white/8 hover:text-ring-accent aria-[current]:text-ring-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring-accent";

function QuickAccountLink({
  href,
  icon,
  label,
}: {
  href: string;
  icon: ReactNode;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="group/link flex items-center gap-3 rounded-xl px-3 py-2.5 font-sans text-xs text-txt-inverse/65 transition-colors hover:bg-white/7 hover:text-ring-accent"
    >
      <span className="text-ring-accent/65">{icon}</span>
      <span className="flex-1">{label}</span>
      <ArrowRight
        size={13}
        className="opacity-35 transition-transform group-hover/link:translate-x-0.5"
      />
    </Link>
  );
}
