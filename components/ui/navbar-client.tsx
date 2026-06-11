"use client";

import React, { useRef, useState, useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  Menu,
  X,
  ArrowUpRight,
} from "lucide-react";

const menuLinks = [
  { label: "Sanctuary", href: "/" },
  { label: "Kit Collection", href: "/shop" },
  { label: "Expert AI", href: "/experts" },
  { label: "Community", href: "/blog" },
];

interface NavbarClientProps {
  forceFlat?: boolean;
  position?: "fixed" | "absolute" | "relative" | "sticky";
}

export function NavbarClient({
  forceFlat = false,
  position = "fixed",
}: NavbarClientProps) {
  const pathname = usePathname();
  const isExpertPage = pathname?.startsWith("/experts");

  const effectiveForceFlat = forceFlat || isExpertPage;
  const effectivePosition = isExpertPage ? "relative" : position;

  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isAtTop, setIsAtTop] = useState(true);
  const [hasBeenOpened, setHasBeenOpened] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);

  const tl = useRef<gsap.core.Timeline | null>(null);

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setIsOpen(false);
    setHasBeenOpened(false);
    setIsAtTop(true);
  }

  useEffect(() => {
    if (containerRef.current && tl.current) {
      tl.current.pause(0);

      gsap.set(containerRef.current, { clearProps: "all" });

      gsap.set(".nav-link-item, .nav-sidebar, .nav-mobile-footer", {
        clearProps: "all",
      });
    }
  }, [pathname]);


  // === SCROLL DETECTION FOR FLAT/FLOATING STATE ===
  useEffect(() => {
    const handleScroll = () => {
      setIsAtTop(window.scrollY < 50);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // === BODY LOCK ===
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

  // === ESC KEY TO CLOSE ===
  const closeMenu = useCallback(() => {
    if (isOpen && containerRef.current) {
      tl.current?.reverse();
      tl.current?.eventCallback("onReverseComplete", () => {
        // Clear inline styles so CSS classes take over
        gsap.set(containerRef.current, { clearProps: "width,height" });
        setHasBeenOpened(false);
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

  // === GSAP ANIMATION ===
  useGSAP(
    () => {
      if (!containerRef.current || !contentRef.current) return;

      tl.current = gsap.timeline({ paused: true });

      // Animate to expanded state (always goes to floating style)
      tl.current.to(containerRef.current, {
        width: "96vw",
        duration: 0.16,
        ease: "power3.inOut",
      });

      tl.current.to(
        containerRef.current,
        {
          height: "85vh",
          duration: 0.36,
          ease: "power3.inOut",
        },
        "-=0.01",
      );

      tl.current.fromTo(
        ".nav-link-item",
        { y: 50, opacity: 0 },
        { y: 0, opacity: 1, stagger: 0.05, duration: 0.36, ease: "power2.out" },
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
        // Clear inline styles so CSS classes take over
        gsap.set(containerRef.current, { clearProps: "width,height" });
        setHasBeenOpened(false);
      });
    } else {
      setHasBeenOpened(true);
      tl.current?.play();
    }
    setIsOpen(!isOpen);
  };

  // Determine navbar style: flat at top (only if not opened yet), else floating/compact
  const isFlat = (isAtTop && !isOpen && !hasBeenOpened) || effectiveForceFlat;

  return (
    <div
      className={`pointer-events-none ${effectivePosition} left-0 z-50 flex w-full justify-center transition-all duration-500 ease-in-out ${
        isFlat ? "top-0 px-0" : "top-6 px-4"
      }`}
    >
      <div
        ref={containerRef}
        className={`pointer-events-auto flex h-16 origin-top flex-col overflow-hidden overscroll-contain transition-all duration-500 ease-in-out ${
          isFlat
            ? "w-full max-w-[100vw] rounded-none border-b border-white/10 bg-paper/60 shadow-none backdrop-blur-lg"
            : "w-105 max-w-[95vw] rounded-[32px] border border-white/15 bg-paper/70 shadow-xl shadow-ink/8 backdrop-blur-2xl"
        }`}
        onWheel={(e) => isOpen && e.stopPropagation()}
        onTouchMove={(e) => isOpen && e.stopPropagation()}
      >
        {/* --- HEADER ROW --- */}
        <div className="flex min-h-16 w-full shrink-0 items-center justify-between px-6">
          <Link
            href="/"
            className="group flex items-center gap-2"
            onClick={() => {
              window.scrollTo({ top: 0, behavior: "smooth" });

              if (isOpen) {
                setIsOpen(false);
                tl.current?.reverse();
              }
            }}
          >
            <span className="font-serif text-2xl font-bold text-orchid-main italic">
              *
            </span>
            <span className="font-sans text-lg font-bold tracking-tight text-[#368358]">
              OrchidPal
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleMenu}
              className="flex cursor-pointer items-center gap-2 text-xs font-bold tracking-widest text-ink/60 uppercase transition-colors hover:text-ink"
            >
              <span className="hidden md:block">
                {isOpen ? "Close" : "Menu"}
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-ink/5">
                {isOpen ? <X size={16} /> : <Menu size={16} />}
              </div>
            </button>
          </div>
        </div>

        <div
          ref={contentRef}
          className="flex w-full flex-1 flex-col gap-8 overflow-y-auto px-6 pb-6 opacity-100 md:flex-row md:overflow-visible"
        >
          {/* LEFT: Links */}
          <div className="flex flex-1 flex-col justify-center gap-2 md:gap-4 md:pl-12">
            {menuLinks.map((link, idx) => (
              <div key={idx} className="overflow-hidden">
                <Link
                  href={link.href}
                  className="nav-link-item block font-serif text-5xl leading-[1.1] text-ink transition-colors duration-300 hover:text-orchid-deep md:text-7xl"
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

          {/* RIGHT: Sidebar (Desktop Only) */}
          <div className="nav-sidebar hidden h-full w-1/3 flex-col justify-between rounded-3xl border border-ink/5 bg-white p-6 md:flex">
            <div className="flex items-start justify-between">
              <div className="text-xs font-bold tracking-widest text-orchid-main uppercase">
                Latest Arrival
              </div>
              <ArrowUpRight size={20} className="text-ink/40" />
            </div>
            <div className="flex flex-1 items-center justify-center py-8">
              <div className="h-32 w-32 animate-pulse rounded-full bg-linear-to-tr from-orchid-main to-clay opacity-80 blur-xl" />
              <div className="absolute z-10 font-serif text-3xl text-ink italic">
                Moth Orchid
              </div>
            </div>
            <div>
              <p className="mb-4 text-sm text-ink/60">
                The rare *Phalaenopsis* variant is now available.
              </p>
              <button className="w-full cursor-pointer rounded-xl bg-ink py-3 text-sm font-bold text-white transition-colors hover:bg-orchid-deep">
                View Collection
              </button>
            </div>
          </div>

          {/* MOBILE FOOTER (Mobile Only) */}
          <div className="nav-mobile-footer flex shrink-0 justify-between border-t border-ink/10 pt-4 font-mono text-xs text-ink/50 md:hidden">
            <span>INSTAGRAM</span>
            <span>TWITTER</span>
            <span>LINKEDIN</span>
          </div>
        </div>
      </div>
    </div>
  );
}
