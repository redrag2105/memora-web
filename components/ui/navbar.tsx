"use client";

import { subscribeScroll } from "@/components/landing/lenis-scroll-bridge";
import { useStorefrontMode } from "@/components/shared/storefront-mode-provider";
import { MemoraLogo } from "@/components/ui/memora-logo";
import {
  loadGuestContact,
  GUEST_CONTACT_UPDATED_EVENT,
  type GuestContact,
} from "@/lib/prototype/guest-contact";
import {
  loadPrototypeSavedCart,
  PROTOTYPE_CART_UPDATED_EVENT,
} from "@/lib/prototype/cart";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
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
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

const SCROLL_TOP_THRESHOLD = 40;
const MENU_TRANSITION_PROPERTIES =
  "border-radius,background-color,box-shadow,border-color";

const menuLinks = [
  { label: "Home", href: "/" },
  { label: "Collection", href: "/collection" },
  { label: "Orders", href: "/order-status" },
  { label: "Cart", href: "/cart" },
  { label: "About", href: "/about" },
  { label: "Prototype", href: "/demo" },
];

export function Navbar() {
  const { production, accountEnabled, guestCartEnabled } = useStorefrontMode();
  const showCart = !production || accountEnabled || guestCartEnabled;
  const collectionPath = "/collection";
  const ordersPath = "/order-status";
  const cartPath = "/cart";
  const accountPath = "/profile";
  const links = production ? menuLinks.flatMap((link) => {
    if (link.href === "/demo") return [];
    if (link.href === "/cart") return showCart ? [{ ...link, href: cartPath }] : [];
    return [link];
  }) : menuLinks;
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isAtTop, setIsAtTop] = useState(true);
  const isAtTopRef = useRef(true);
  const [guestContact, setGuestContact] = useState<GuestContact | null>(null);
  const contact = accountEnabled ? null : guestContact;
  const [cartCount, setCartCount] = useState(0);
  const showLocalCartCount = !production && !accountEnabled && !guestCartEnabled;
  const visibleCartCount = showLocalCartCount ? cartCount : 0;
  const tl = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    return subscribeScroll((scrollY) => {
      const nextIsAtTop = scrollY < SCROLL_TOP_THRESHOLD;
      if (nextIsAtTop === isAtTopRef.current) return;
      isAtTopRef.current = nextIsAtTop;
      setIsAtTop(nextIsAtTop);
    });
  }, []);

  useEffect(() => {
    if (accountEnabled) return;
    let cancelled = false;
    const refreshCustomerUi = () => {
      if (cancelled) return;
      if (!accountEnabled) setGuestContact(loadGuestContact());
      if (showLocalCartCount) setCartCount(loadPrototypeSavedCart().length);
    };
    queueMicrotask(refreshCustomerUi);
    window.addEventListener(GUEST_CONTACT_UPDATED_EVENT, refreshCustomerUi);
    window.addEventListener(PROTOTYPE_CART_UPDATED_EVENT, refreshCustomerUi);
    window.addEventListener("focus", refreshCustomerUi);
    return () => {
      cancelled = true;
      window.removeEventListener(
        GUEST_CONTACT_UPDATED_EVENT,
        refreshCustomerUi,
      );
      window.removeEventListener(
        PROTOTYPE_CART_UPDATED_EVENT,
        refreshCustomerUi,
      );
      window.removeEventListener("focus", refreshCustomerUi);
    };
  }, [accountEnabled, showLocalCartCount]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const closeMenu = useCallback(() => {
    if (isOpen && containerRef.current) {
      // GSAP owns menu dimensions; CSS transitions only own the scroll morph.
      gsap.set(containerRef.current, {
        transitionProperty: MENU_TRANSITION_PROPERTIES,
      });
      tl.current?.reverse();
      setIsOpen(false);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeMenu();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeMenu]);

  useGSAP(
    () => {
      if (!containerRef.current || !contentRef.current) return;

      // Keep the closed menu out of painting and hit testing, including its blur.
      gsap.set(contentRef.current, { autoAlpha: 0 });
      tl.current = gsap.timeline({
        paused: true,
        onComplete: () => {
          gsap.set(containerRef.current, { clearProps: "transitionProperty" });
        },
        onReverseComplete: () => {
          gsap.set(containerRef.current, {
            clearProps: "width,height,transitionProperty",
          });
        },
      });
      tl.current.set(contentRef.current, { autoAlpha: 1 }, 0);

      tl.current.to(containerRef.current, {
        width: "96vw",
        duration: 0.6,
        ease: "power3.inOut",
      });

      tl.current.to(
        containerRef.current,
        {
          height: "85vh",
          duration: 0.6,
          ease: "power3.inOut",
        },
        "-=0.2",
      );

      tl.current.fromTo(
        ".nav-link-item",
        { y: 50, opacity: 0 },
        { y: 0, opacity: 1, stagger: 0.05, duration: 0.4, ease: "power2.out" },
        "-=0.3",
      );

      tl.current.fromTo(
        ".nav-sidebar, .nav-mobile-footer",
        { opacity: 0, x: 20 },
        { opacity: 1, x: 0, duration: 0.5 },
        "<",
      );
    },
    { scope: containerRef },
  );

  const toggleMenu = () => {
    if (isOpen) {
      closeMenu();
    } else {
      gsap.set(containerRef.current, {
        transitionProperty: MENU_TRANSITION_PROPERTIES,
      });
      tl.current?.play();
      setIsOpen(true);
    }
  };

  const isFlat = isAtTop && !isOpen;
  const isCompact = !isFlat && !isOpen;

  return (
    <div
      className={cn(
        "pointer-events-none fixed left-0 z-50 flex w-full justify-center",
        "transition-[top,padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
        isFlat ? "top-0 px-0" : "top-3 px-3 sm:top-4 sm:px-4",
      )}
    >
      <div
        ref={containerRef}
        data-nav-state={isOpen ? "open" : isFlat ? "flat" : "compact"}
        className={cn(
          "pointer-events-auto flex origin-top flex-col overscroll-contain",
          "transition-[width,height,border-radius,background-color,box-shadow,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
          isFlat
            ? "h-16 w-full max-w-none rounded-none border-b border-ring-accent/15 bg-ring-secondary shadow-none"
            : isOpen
              ? "h-16 w-full max-w-none rounded-[28px] border border-ring-accent/25 bg-ring-secondary shadow-2xl shadow-black/40"
              : "h-12 w-[min(100%,24rem)] rounded-full border border-ring-accent/28 bg-ring-secondary shadow-[0_10px_40px_rgba(0,0,0,0.32)]",
        )}
        onWheel={(e) => isOpen && e.stopPropagation()}
        onTouchMove={(e) => isOpen && e.stopPropagation()}
      >
        <div
          className={cn(
            "flex w-full shrink-0 items-center justify-between gap-3",
            isCompact ? "h-12 px-4 sm:px-5" : "h-16 px-6",
          )}
        >
          <Link
            href="/"
            className="group flex h-full shrink-0 items-center"
            onClick={() => {
              window.scrollTo({ top: 0, behavior: "smooth" });

              if (isOpen) {
                closeMenu();
              }
            }}
          >
            <MemoraLogo
              size={isCompact ? "sm" : "md"}
              showWordmark={isCompact ? "responsive" : true}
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
              className="font-sans text-[9px] tracking-[0.22em] text-txt-inverse/52 uppercase transition-colors hover:text-ring-accent"
            >
              Collection
            </Link>
            <Link
              href={ordersPath}
              className="font-sans text-[9px] tracking-[0.22em] text-txt-inverse/52 uppercase transition-colors hover:text-ring-accent"
            >
              Orders
            </Link>
            <Link
              href="/about"
              className="font-sans text-[9px] tracking-[0.22em] text-txt-inverse/52 uppercase transition-colors hover:text-ring-accent"
            >
              About
            </Link>
          </nav>

          <div className="flex h-full shrink-0 items-center gap-1.5 sm:gap-2">
            {showCart && <Link
              href={cartPath}
              aria-label={showLocalCartCount ? `Cart with ${cartCount} ${cartCount === 1 ? "item" : "items"}` : "Cart"}
              title="Cart"
              className={cn(
                "relative grid place-items-center rounded-full border border-ring-accent/15 bg-white/4 text-txt-inverse/65 transition-colors hover:border-ring-accent/40 hover:bg-white/8 hover:text-ring-accent",
                isCompact ? "size-7" : "size-8",
              )}
            >
              <ShoppingBag size={isCompact ? 14 : 15} strokeWidth={1.7} />
              {visibleCartCount > 0 ? (
                <span className="absolute -top-1 -right-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-ring-accent px-1 font-sans text-[8px] leading-none font-bold text-ring-secondary">
                  {visibleCartCount > 9 ? "9+" : visibleCartCount}
                </span>
              ) : null}
            </Link>}

            <div className="group/account relative flex h-full items-center">
              <Link
                href={accountPath}
                aria-label="Open My Memora"
                title={contact?.name ?? "My Memora"}
                className={cn(
                  "grid place-items-center rounded-full border text-[10px] font-semibold uppercase transition-all",
                  contact
                    ? "border-ring-accent/45 bg-ring-accent text-ring-secondary"
                    : "border-ring-accent/15 bg-ring-primary/25 text-txt-inverse/65 hover:border-ring-accent/40 hover:text-ring-accent",
                  isCompact ? "size-7" : "size-8",
                )}
              >
                {contact ? (
                  contact.name.slice(0, 1)
                ) : (
                  <UserRound size={isCompact ? 14 : 15} strokeWidth={1.7} />
                )}
              </Link>

              <div className="pointer-events-none invisible absolute top-full right-0 z-[80] w-64 translate-y-1 pt-2 opacity-0 transition-all duration-200 group-focus-within/account:pointer-events-auto group-focus-within/account:visible group-focus-within/account:translate-y-0 group-focus-within/account:opacity-100 group-hover/account:pointer-events-auto group-hover/account:visible group-hover/account:translate-y-0 group-hover/account:opacity-100">
                <div className="overflow-hidden rounded-2xl border border-ring-accent/22 bg-ring-secondary/96 p-2 text-txt-inverse shadow-[0_22px_60px_rgba(0,0,0,0.35)] backdrop-blur-2xl">
                  <div className="border-b border-ring-accent/12 px-3 py-3">
                    <p className="truncate font-serif text-lg text-txt-inverse">
                      {contact?.name ?? "My Memora"}
                    </p>
                    <p className="mt-1 truncate font-sans text-[10px] text-txt-inverse/48">
                      {contact?.email ??
                        (accountEnabled ? "Your account and orders" : showCart
                          ? "Your orders, cart, and contact details"
                          : "Your orders and contact details")}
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
                    {showCart && <QuickAccountLink
                      href={cartPath}
                      icon={<ShoppingBag size={15} />}
                      label={`Cart${visibleCartCount ? ` · ${visibleCartCount}` : ""}`}
                    />}
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleMenu}
              aria-label={isOpen ? "Close menu" : "Open menu"}
              className={cn(
                "grid cursor-pointer place-items-center rounded-full border border-ring-accent/15 bg-white/4 text-txt-inverse/65 transition-colors hover:border-ring-accent/40 hover:bg-white/8 hover:text-ring-accent",
                isCompact ? "size-7" : "size-8",
              )}
            >
              {isOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
          </div>
        </div>

        <div
          ref={contentRef}
          aria-hidden={!isOpen}
          inert={!isOpen}
          className="invisible flex min-h-0 w-full flex-1 flex-col gap-8 overflow-y-auto px-6 pb-6 md:flex-row"
        >
          <div className="flex flex-1 flex-col justify-center gap-2 md:gap-4 md:pl-12">
            {links.map((link, idx) => (
              <div key={idx} className="overflow-hidden">
                <Link
                  href={link.href}
                  className="nav-link-item block font-serif text-4xl leading-[1.1] text-txt-inverse transition-colors duration-300 hover:text-ring-accent md:text-6xl"
                  onClick={closeMenu}
                >
                  {link.label}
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
        </div>
      </div>
    </div>
  );
}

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
