"use client";

import { subscribeScroll } from "@/components/landing/lenis-scroll-bridge";
import { BioringLogo } from "@/components/ui/bioring-logo";
import {
  getPrototypeCustomerSession,
  PROTOTYPE_SESSION_UPDATED_EVENT,
  type PrototypeCustomerSession,
} from "@/lib/prototype/auth";
import {
  loadPrototypeSavedCart,
  PROTOTYPE_CART_UPDATED_EVENT,
} from "@/lib/prototype/cart";
import { tw } from "@/lib/ui/bioring-tw";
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

const menuLinks = [
  { label: "Home", href: "/" },
  { label: "Collection", href: "/collection" },
  { label: "Orders", href: "/order-status" },
  { label: "Cart", href: "/cart" },
  { label: "About", href: "/about" },
  { label: "Prototype", href: "/demo" },
];

export function Navbar() {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isAtTop, setIsAtTop] = useState(true);
  const [session, setSession] = useState<PrototypeCustomerSession | null>(null);
  const [cartCount, setCartCount] = useState(0);
  const tl = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    return subscribeScroll((scrollY) => {
      setIsAtTop(scrollY < SCROLL_TOP_THRESHOLD);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const refreshCustomerUi = () => {
      if (cancelled) return;
      setSession(getPrototypeCustomerSession());
      setCartCount(loadPrototypeSavedCart().length);
    };
    queueMicrotask(refreshCustomerUi);
    window.addEventListener(PROTOTYPE_SESSION_UPDATED_EVENT, refreshCustomerUi);
    window.addEventListener(PROTOTYPE_CART_UPDATED_EVENT, refreshCustomerUi);
    window.addEventListener("focus", refreshCustomerUi);
    return () => {
      cancelled = true;
      window.removeEventListener(
        PROTOTYPE_SESSION_UPDATED_EVENT,
        refreshCustomerUi,
      );
      window.removeEventListener(
        PROTOTYPE_CART_UPDATED_EVENT,
        refreshCustomerUi,
      );
      window.removeEventListener("focus", refreshCustomerUi);
    };
  }, []);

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
      tl.current?.reverse();
      tl.current?.eventCallback("onReverseComplete", () => {
        gsap.set(containerRef.current, { clearProps: "width,height" });
      });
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

      tl.current = gsap.timeline({ paused: true });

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
      tl.current?.reverse();
      tl.current?.eventCallback("onReverseComplete", () => {
        gsap.set(containerRef.current, { clearProps: "width,height" });
      });
    } else {
      tl.current?.play();
    }
    setIsOpen(!isOpen);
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
            ? "h-16 w-full max-w-none rounded-none border-b border-ring-accent/15 bg-ring-secondary/55 shadow-none backdrop-blur-xl"
            : isOpen
              ? "h-16 w-full max-w-none rounded-[28px] border border-ring-accent/25 bg-ring-secondary/92 shadow-2xl shadow-black/40 backdrop-blur-2xl"
              : "h-12 w-[min(100%,24rem)] rounded-full border border-ring-accent/28 bg-ring-secondary/92 shadow-[0_10px_40px_rgba(0,0,0,0.32)] backdrop-blur-2xl",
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
                setIsOpen(false);
                tl.current?.reverse();
              }
            }}
          >
            <BioringLogo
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
              href="/collection"
              className="font-sans text-[9px] tracking-[0.22em] text-txt-inverse/52 uppercase transition-colors hover:text-ring-accent"
            >
              Collection
            </Link>
            <Link
              href="/order-status"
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
            <Link
              href="/cart"
              aria-label={`Cart with ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
              title="Cart"
              className={cn(
                "relative grid place-items-center rounded-full border border-ring-accent/15 bg-white/4 text-txt-inverse/65 transition-colors hover:border-ring-accent/40 hover:bg-white/8 hover:text-ring-accent",
                isCompact ? "size-7" : "size-8",
              )}
            >
              <ShoppingBag size={isCompact ? 14 : 15} strokeWidth={1.7} />
              {cartCount > 0 ? (
                <span className="absolute -top-1 -right-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-ring-accent px-1 font-sans text-[8px] leading-none font-bold text-ring-secondary">
                  {cartCount > 9 ? "9+" : cartCount}
                </span>
              ) : null}
            </Link>

            <div className="group/account relative flex h-full items-center">
              <Link
                href="/profile"
                aria-label="Open profile"
                title={session ? session.email : "Profile"}
                className={cn(
                  "grid place-items-center rounded-full border text-[10px] font-semibold uppercase transition-all",
                  session
                    ? "border-ring-accent/45 bg-ring-accent text-ring-secondary"
                    : "border-ring-accent/15 bg-ring-primary/25 text-txt-inverse/65 hover:border-ring-accent/40 hover:text-ring-accent",
                  isCompact ? "size-7" : "size-8",
                )}
              >
                {session ? (
                  session.email.slice(0, 1)
                ) : (
                  <UserRound size={isCompact ? 14 : 15} strokeWidth={1.7} />
                )}
              </Link>

              <div className="pointer-events-none invisible absolute top-full right-0 z-[80] w-64 translate-y-1 pt-2 opacity-0 transition-all duration-200 group-focus-within/account:pointer-events-auto group-focus-within/account:visible group-focus-within/account:translate-y-0 group-focus-within/account:opacity-100 group-hover/account:pointer-events-auto group-hover/account:visible group-hover/account:translate-y-0 group-hover/account:opacity-100">
                <div className="overflow-hidden rounded-2xl border border-ring-accent/22 bg-ring-secondary/96 p-2 text-txt-inverse shadow-[0_22px_60px_rgba(0,0,0,0.35)] backdrop-blur-2xl">
                  <div className="border-b border-ring-accent/12 px-3 py-3">
                    <p className="truncate font-serif text-lg text-txt-inverse">
                      {session ? "Your BioRing account" : "Guest customer"}
                    </p>
                    <p className="mt-1 truncate font-sans text-[10px] text-txt-inverse/48">
                      {session?.email ?? "Log in when you create an Order"}
                    </p>
                  </div>
                  <div className="py-1">
                    <QuickAccountLink
                      href="/profile"
                      icon={<UserRound size={15} />}
                      label="Profile"
                    />
                    <QuickAccountLink
                      href="/order-status"
                      icon={<PackageSearch size={15} />}
                      label="Orders"
                    />
                    <QuickAccountLink
                      href="/cart"
                      icon={<ShoppingBag size={15} />}
                      label={`Cart${cartCount ? ` · ${cartCount}` : ""}`}
                    />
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
          className="flex w-full flex-1 flex-col gap-8 overflow-y-auto px-6 pb-6 opacity-100 md:flex-row"
        >
          <div className="flex flex-1 flex-col justify-center gap-2 md:gap-4 md:pl-12">
            {menuLinks.map((link, idx) => (
              <div key={idx} className="overflow-hidden">
                <Link
                  href={link.href}
                  className="nav-link-item block font-serif text-4xl leading-[1.1] text-txt-inverse transition-colors duration-300 hover:text-ring-accent md:text-6xl"
                  onClick={() => {
                    setIsOpen(false);
                    tl.current?.reverse();
                  }}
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
                href="/collection"
                className={cn(tw.btnPrimary, "block w-full py-3 text-center")}
                onClick={() => {
                  setIsOpen(false);
                  tl.current?.reverse();
                }}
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
