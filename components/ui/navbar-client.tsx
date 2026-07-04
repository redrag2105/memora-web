"use client";

import React, { useRef, useState, useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { Menu, X, ArrowUpRight } from "lucide-react";

const menuLinks = [
  { label: "Home", href: "/" },
  { label: "Living Memory", href: "/#living-memory" },
  { label: "Manifesto", href: "/#manifesto" },
  { label: "Atelier", href: "/#atelier" },
  { label: "Collection", href: "/shop" },
  { label: "3D Preview", href: "/shop/immersive" },
  { label: "About", href: "/about" },
];

const socialLinks = [
  { label: "Instagram", href: "https://www.instagram.com/bioring" },
  { label: "LinkedIn", href: "https://www.linkedin.com/company/bioring" },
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

  const effectiveForceFlat = forceFlat;
  const effectivePosition = position;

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

  useEffect(() => {
    const handleScroll = () => {
      setIsAtTop(window.scrollY < 50);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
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

  useGSAP(
    () => {
      if (!containerRef.current || !contentRef.current) return;

      tl.current = gsap.timeline({ paused: true });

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
        {
          y: 0,
          opacity: 1,
          stagger: 0.05,
          duration: 0.36,
          ease: "power2.out",
        },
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
        setHasBeenOpened(false);
      });
    } else {
      setHasBeenOpened(true);
      tl.current?.play();
    }
    setIsOpen(!isOpen);
  };

  const isFlat = (isAtTop && !isOpen && !hasBeenOpened) || effectiveForceFlat;
  const isShowcaseHome = pathname === "/";

  const navShellClass = isShowcaseHome
    ? isFlat
      ? "w-full max-w-[100vw] rounded-none border-b border-border-light bg-ring-background/75 shadow-none backdrop-blur-xl"
      : "w-105 max-w-[95vw] rounded-[32px] border border-border-light bg-ring-surface/90 shadow-xl shadow-ring-primary/5 backdrop-blur-2xl"
    : isFlat
      ? "w-full max-w-[100vw] rounded-none border-b border-white/10 bg-paper/60 shadow-none backdrop-blur-lg"
      : "w-105 max-w-[95vw] rounded-[32px] border border-white/15 bg-paper/70 shadow-xl shadow-ink/8 backdrop-blur-2xl";

  const brandTextClass = isShowcaseHome
    ? "font-sans text-lg font-bold tracking-tight text-text-main"
    : "font-sans text-lg font-bold tracking-tight text-bioring-ink";

  const menuBtnClass = isShowcaseHome
    ? "flex cursor-pointer items-center gap-2 text-xs font-bold tracking-widest text-text-muted uppercase transition-colors hover:text-text-accent"
    : "flex cursor-pointer items-center gap-2 text-xs font-bold tracking-widest text-ink/60 uppercase transition-colors hover:text-ink";

  const menuLinkClass = isShowcaseHome
    ? "nav-link-item block font-serif text-5xl leading-[1.1] text-text-main transition-colors duration-300 hover:text-text-accent md:text-7xl"
    : "nav-link-item block font-serif text-5xl leading-[1.1] text-ink transition-colors duration-300 hover:text-bioring-gold-deep md:text-7xl";

  const menuSidebarClass =
    "nav-sidebar hidden h-full w-1/3 flex-col justify-between rounded-3xl border border-ink/5 bg-white p-6 md:flex";

  const menuIconBgClass = isShowcaseHome
    ? "flex h-8 w-8 items-center justify-center rounded-full bg-ring-primary/5"
    : "flex h-8 w-8 items-center justify-center rounded-full bg-ink/5";

  const isStudioDesign = /\/shop\/[^/]+\/design\/?$/.test(pathname);
  if (isStudioDesign) {
    return null;
  }

  return (
    <div
      className={`pointer-events-none ${effectivePosition} left-0 z-50 flex w-full justify-center transition-all duration-500 ease-in-out ${
        isFlat ? "top-0 px-0" : "top-6 px-4"
      }`}
    >
      <div
        ref={containerRef}
        className={`pointer-events-auto flex h-16 origin-top flex-col overflow-hidden overscroll-contain transition-all duration-500 ease-in-out ${navShellClass}`}
        onWheel={(e) => isOpen && e.stopPropagation()}
        onTouchMove={(e) => isOpen && e.stopPropagation()}
      >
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
            <span className="font-serif text-2xl font-bold text-bioring-gold italic">
              ○
            </span>
            <span className={brandTextClass}>
              BioRing
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleMenu}
              className={menuBtnClass}
            >
              <span className="hidden md:block">
                {isOpen ? "Close" : "Menu"}
              </span>
              <div className={menuIconBgClass}>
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
                  className={menuLinkClass}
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

          <div className={menuSidebarClass}>
            <div className="flex items-start justify-between">
              <div className="text-xs font-bold tracking-widest text-bioring-gold uppercase">
                Featured
              </div>
              <ArrowUpRight size={20} className="text-ink/40" />
            </div>
            <div className="relative flex flex-1 items-center justify-center py-8">
              <div className="h-32 w-32 animate-pulse rounded-full bg-linear-to-tr from-bioring-gold to-bioring-rose opacity-80 blur-xl" />
              <div className="absolute z-10 font-serif text-3xl text-ink italic">
                Voice Ring
              </div>
            </div>
            <div>
              <p className="mb-4 text-sm text-ink/60">
                Engrave a voice waveform and unlock memories through QR.
              </p>
              <Link
                href="/shop"
                className="block w-full cursor-pointer rounded-xl bg-ink py-3 text-center text-sm font-bold text-white transition-colors hover:bg-bioring-gold-deep"
              >
                View Collection
              </Link>
            </div>
          </div>

          <div className="nav-mobile-footer flex shrink-0 justify-between border-t border-ink/10 pt-4 font-mono text-xs text-ink/50 md:hidden">
            {socialLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="uppercase transition-colors hover:text-bioring-gold-deep"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
