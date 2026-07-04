"use client";

import React, { useRef, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Menu, X, ArrowUpRight, ShoppingBag } from "lucide-react";
import { useCartStore } from "@/lib/stores/cart-store";
import { subscribeScroll } from "@/components/landing/lenis-scroll-bridge";
import { BioringLogo } from "@/components/ui/bioring-logo";
import { cn } from "@/lib/utils";

const SCROLL_TOP_THRESHOLD = 40;

const menuLinks = [
  { label: "Collection", href: "#capabilities" },
  { label: "Journey", href: "#journey" },
  { label: "Memory", href: "#memory" },
  { label: "Atelier", href: "#atelier" },
  { label: "Shop", href: "/shop" },
  { label: "Ring Studio", href: "/shop/studio" },
];

export function Navbar() {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isAtTop, setIsAtTop] = useState(true);
  const tl = useRef<gsap.core.Timeline | null>(null);

  const cartItemCount = useCartStore((state) => state.getItemCount());

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    return subscribeScroll((scrollY) => {
      setIsAtTop(scrollY < SCROLL_TOP_THRESHOLD);
    });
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
          "pointer-events-auto flex origin-top flex-col overflow-hidden overscroll-contain",
          "transition-[width,height,border-radius,background-color,box-shadow,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
          isFlat
            ? "h-16 w-full max-w-none rounded-none border-b border-ring-accent/15 bg-ring-secondary/55 shadow-none backdrop-blur-xl"
            : isOpen
              ? "h-16 w-full max-w-none rounded-[28px] border border-ring-accent/25 bg-ring-secondary/92 shadow-2xl shadow-black/40 backdrop-blur-2xl"
              : "h-12 w-[min(100%,27rem)] rounded-full border border-ring-accent/28 bg-ring-secondary/88 shadow-[0_10px_40px_rgba(0,0,0,0.38)] backdrop-blur-2xl",
        )}
        onWheel={(e) => isOpen && e.stopPropagation()}
        onTouchMove={(e) => isOpen && e.stopPropagation()}
      >
        <div
          className={cn(
            "flex w-full shrink-0 items-center justify-between gap-3",
            isCompact ? "min-h-12 px-4 sm:px-5" : "min-h-16 px-6",
          )}
        >
          <Link
            href="/"
            className="group shrink-0"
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

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link
              href="/shop/studio"
              className={cn(
                "items-center gap-1.5 rounded-full border border-ring-accent/20 bioring-label text-ring-accent/80 transition-colors hover:border-ring-accent/40 hover:text-ring-accent",
                isCompact
                  ? "hidden px-2.5 py-1 text-[7px] lg:inline-flex"
                  : "hidden px-3 py-1.5 text-[8px] sm:inline-flex",
              )}
              title="Ring Studio"
            >
              Studio
            </Link>

            <Link
              href="/cart"
              className={cn(
                "relative flex items-center justify-center rounded-full border border-ring-accent/20 text-ring-accent/70 transition-colors hover:border-ring-accent/40 hover:text-ring-accent",
                isCompact ? "h-7 w-7" : "h-8 w-8",
              )}
            >
              <ShoppingBag size={isCompact ? 14 : 16} />
              {mounted && cartItemCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-ring-accent text-[10px] font-bold text-ring-secondary">
                  {cartItemCount > 99 ? "99+" : cartItemCount}
                </span>
              )}
            </Link>

            <button
              onClick={toggleMenu}
              className="flex cursor-pointer items-center gap-2 text-xs font-medium tracking-[0.22em] text-txt-inverse/55 uppercase transition-colors hover:text-ring-accent"
            >
              <span className={cn(isCompact ? "hidden lg:block" : "hidden md:block")}>
                {isOpen ? "Close" : "Menu"}
              </span>
              <div
                className={cn(
                  "flex items-center justify-center rounded-full border border-ring-accent/15 bg-ring-primary/30",
                  isCompact ? "h-7 w-7" : "h-8 w-8",
                )}
              >
                {isOpen ? <X size={16} /> : <Menu size={16} />}
              </div>
            </button>
          </div>
        </div>

        <div
          ref={contentRef}
          className="flex w-full flex-1 flex-col gap-8 overflow-y-auto px-6 pb-6 opacity-100 md:flex-row md:overflow-visible"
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
              <div className="bioring-label text-ring-accent/70">Featured</div>
              <ArrowUpRight size={20} className="text-ring-accent/50" />
            </div>
            <div className="relative flex flex-1 items-center justify-center py-8">
              <div className="h-32 w-32 rounded-full bg-ring-accent/15 blur-2xl" />
              <div className="absolute z-10 text-center font-serif text-2xl leading-tight text-txt-inverse">
                Fingerprint
                <span className="mt-1 block text-sm italic text-ring-accent">
                  Collection
                </span>
              </div>
            </div>
            <div>
              <p className="mb-4 bioring-body-sm text-txt-inverse/55">
                Biometric engraving — voice, pulse, and touch preserved in gold.
              </p>
              <Link
                href="/shop/studio"
                className="promo-btn-primary block w-full py-3 text-center"
                onClick={() => {
                  setIsOpen(false);
                  tl.current?.reverse();
                }}
              >
                Ring Studio
              </Link>
            </div>
          </div>

          <div className="nav-mobile-footer flex shrink-0 justify-between border-t border-ring-accent/15 pt-4 bioring-label text-txt-inverse/40 md:hidden">
            <span>Instagram</span>
            <span>Pinterest</span>
            <span>Contact</span>
          </div>
        </div>
      </div>
    </div>
  );
}
