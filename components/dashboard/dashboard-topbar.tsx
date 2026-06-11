"use client";

import { memo, useRef, useEffect, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Bell, User, Settings, LogOut, ChevronDown, Menu } from "lucide-react";

// ============================================================================
// TYPES
// ============================================================================
export type DashboardRole = "admin" | "manager" | "staff" | "expert";

export interface DashboardUser {
  name: string;
  initials: string;
  avatar?: string;
  image?: string;
  picture?: string;
  role: DashboardRole;
}

// Helper to get the best available avatar URL
const getUserAvatarUrl = (user: DashboardUser): string | null => {
  return user.avatar || user.image || user.picture || null;
};

// Role badge label mapping
const roleBadgeLabels: Record<DashboardRole, string> = {
  admin: "ADM",
  manager: "MGR",
  staff: "STF",
  expert: "EXP",
};

// ============================================================================
// ANIMATION CONSTANTS
// ============================================================================
const EASES = {
  out: "power3.out",
  in: "power2.in",
  bounce: "back.out(1.4)",
};

const TIMING = {
  entrance: 0.4,
  titleExit: 0.15,
  titleEnter: 0.3,
  stagger: 0.06,
  hover: 0.15,
  focus: 0.2,
};

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ============================================================================
// ROUTE-BASED TITLE CONFIGURATION
// ============================================================================
interface PageMeta {
  title: string;
  subtitle?: string;
}

const routeTitles: Record<string, PageMeta> = {
  "/manager": { title: "Dashboard", subtitle: "Operations overview" },
  "/manager/products": { title: "Products", subtitle: "Catalog management" },
  "/manager/orders": { title: "Orders", subtitle: "Order management" },
  "/manager/orders/invoices": {
    title: "Invoices",
    subtitle: "Invoice records",
  },
  "/manager/customers": { title: "Customers", subtitle: "Customer records" },
  "/manager/finances/overview": {
    title: "Finances",
    subtitle: "Financial overview",
  },
  "/manager/finances/transactions": {
    title: "Transactions",
    subtitle: "Transaction ledger",
  },
  "/manager/contact": { title: "Contact", subtitle: "Inbox" },
  "/manager/licenses": { title: "License Keys", subtitle: "Key management" },
  "/manager/licenses/generate": {
    title: "Generate Keys",
    subtitle: "Create new keys",
  },
  "/manager/licenses/qr": { title: "QR Export", subtitle: "Export QR codes" },

  "/admin": { title: "Admin Panel", subtitle: "System administration" },
  "/admin/customers-team": {
    title: "Customers & Team",
    subtitle: "Unified user directory",
  },
  "/admin/roles-permissions": {
    title: "Roles & Permissions",
    subtitle: "RBAC governance",
  },
  "/admin/audit-logs": {
    title: "Audit Logs",
    subtitle: "System event timeline",
  },
  "/staff": { title: "Staff Dashboard", subtitle: "Technical operations" },
  "/staff/fleet": {
    title: "Device Fleet",
    subtitle: "Monitor all deployed hardware devices",
  },
  "/staff/provisioning": {
    title: "Mapping & Provisioning",
    subtitle: "Manage hardware-device ownership and activation",
  },
  "/staff/operations": {
    title: "Remote Operations",
    subtitle: "Remotely diagnose hardware devices",
  },
  "/staff/logs": {
    title: "System Logs & Security",
    subtitle: "System transparency and audit tracking",
  },
  "/expert": {
    title: "Species Library",
    subtitle: "Base rule catalog for orchid species",
  },
  "/expert/booking": { title: "Booking", subtitle: "Feature in development" },
  "/expert/environment": {
    title: "Species Library",
    subtitle: "Legacy route redirected to species workspace",
  },
  "/expert/rules": {
    title: "Species Library",
    subtitle: "Legacy route redirected to species workspace",
  },
  "/expert/simulator": {
    title: "Species Library",
    subtitle: "Legacy route redirected to species workspace",
  },
};

function getPageMeta(pathname: string, status: string | null): PageMeta {
  if (pathname === "/manager/orders" && status === "PENDING") {
    return { title: "Pending Orders", subtitle: "Orders awaiting processing" };
  }
  if (routeTitles[pathname]) return routeTitles[pathname];
  const basePath = pathname.split("?")[0];
  if (routeTitles[basePath]) return routeTitles[basePath];
  const segments = basePath.split("/").filter(Boolean);
  while (segments.length > 0) {
    const parentPath = "/" + segments.join("/");
    if (routeTitles[parentPath]) return routeTitles[parentPath];
    segments.pop();
  }
  return { title: "Dashboard", subtitle: "" };
}

// ============================================================================
// TOPBAR COMPONENT
// ============================================================================
interface DashboardTopbarProps {
  user?: DashboardUser;
  isMobile?: boolean;
  onMobileMenuOpen?: () => void;
  onLogout?: () => void;
  onProfileClick?: () => void;
  onSettingsClick?: () => void;
}

// Default user for standalone usage (e.g., DashboardLayout)
const defaultUser: DashboardUser = {
  name: "User",
  initials: "U",
  role: "manager",
};

// Shared fallback avatar used when a user object doesn't provide an image
const DEFAULT_AVATAR_URL = "https://lh3.googleusercontent.com/a/default-user";

export const DashboardTopbar = memo(function DashboardTopbar({
  user = defaultUser,
  isMobile = false,
  onMobileMenuOpen,
  onLogout,
  onProfileClick,
  onSettingsClick,
}: DashboardTopbarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const topbarRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  // const searchRef = useRef<HTMLInputElement>(null);
  const bellRef = useRef<HTMLButtonElement>(null);
  const badgeRef = useRef<HTMLSpanElement>(null);
  const previousRouteKey = useRef<string>("");
  const hasEntrance = useRef(false);
  const [isHydrated, setIsHydrated] = useState(false);

  // Dynamic page meta from route
  const status = searchParams.get("status");
  const routeKey = `${pathname}?status=${status ?? ""}`;
  const pageMeta = useMemo(
    () => getPageMeta(pathname, status),
    [pathname, status],
  );

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  // ============================================================================
  // TOPBAR ENTRANCE ANIMATION
  // ============================================================================
  useGSAP(
    () => {
      if (hasEntrance.current || !topbarRef.current) return;
      hasEntrance.current = true;

      if (prefersReducedMotion()) {
        gsap.set(topbarRef.current, { autoAlpha: 1 });
        gsap.set(".topbar-element", { autoAlpha: 1 });
        return;
      }

      const tl = gsap.timeline();

      // Container entrance with blur dissolve
      tl.fromTo(
        topbarRef.current,
        { autoAlpha: 0, filter: "blur(3px)" },
        {
          autoAlpha: 1,
          filter: "blur(0px)",
          duration: TIMING.entrance,
          ease: EASES.out,
          force3D: true,
        },
      );

      // Staggered element reveal
      const elements = topbarRef.current.querySelectorAll(".topbar-element");
      if (elements.length) {
        tl.fromTo(
          elements,
          { autoAlpha: 0, y: 6 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.3,
            ease: EASES.out,
            stagger: TIMING.stagger,
            force3D: true,
          },
          "-=0.2",
        );
      }

      // Notification badge entrance
      if (badgeRef.current) {
        tl.fromTo(
          badgeRef.current,
          { scale: 0, autoAlpha: 0 },
          {
            scale: 1,
            autoAlpha: 1,
            duration: 0.25,
            ease: EASES.bounce,
          },
          "-=0.1",
        );
      }
    },
    { scope: topbarRef, dependencies: [] },
  );

  // ============================================================================
  // DYNAMIC TITLE ANIMATION ON ROUTE CHANGE
  // ============================================================================
  useEffect(() => {
    if (previousRouteKey.current === routeKey) return;

    if (!titleRef.current) {
      previousRouteKey.current = routeKey;
      return;
    }

    // Initial mount should not run route transition animation
    if (!previousRouteKey.current) {
      previousRouteKey.current = routeKey;
      return;
    }

    previousRouteKey.current = routeKey;

    if (prefersReducedMotion()) return;

    gsap.killTweensOf([titleRef.current, subtitleRef.current]);

    gsap.fromTo(
      titleRef.current,
      { autoAlpha: 0, y: 8 },
      {
        autoAlpha: 1,
        y: 0,
        duration: TIMING.titleEnter,
        ease: EASES.out,
        force3D: true,
      },
    );

    if (subtitleRef.current) {
      gsap.fromTo(
        subtitleRef.current,
        { autoAlpha: 0, y: 6 },
        {
          autoAlpha: 1,
          y: 0,
          duration: TIMING.titleEnter * 0.9,
          ease: EASES.out,
          delay: 0.04,
        },
      );
    }
  }, [routeKey]);

  // SEARCH BAR REMOVED

  // Restore contextSafe for icon/animation handlers
  const { contextSafe } = useGSAP();

  // ============================================================================
  // ICON HOVER ANIMATIONS
  // ============================================================================
  const handleIconHover = contextSafe(
    (element: HTMLElement, enter: boolean) => {
      if (prefersReducedMotion()) return;
      gsap.to(element, {
        scale: enter ? 1.06 : 1,
        duration: TIMING.hover,
        ease: EASES.out,
      });
    },
  );

  // ============================================================================
  // AVATAR CLICK ANIMATION
  // ============================================================================
  const handleAvatarClick = contextSafe((element: HTMLElement) => {
    if (prefersReducedMotion()) return;
    gsap.fromTo(
      element,
      { scale: 0.96 },
      { scale: 1, duration: 0.2, ease: EASES.bounce },
    );
  });

  return (
    <header
      ref={topbarRef}
      className={cn(
        // Structural - seamless with sidebar
        "sticky top-0 z-30",
        "flex h-16 items-center justify-between",
        "px-5",
        // Glass system - EXACT match with sidebar
        "bg-paper/80 backdrop-blur-xl",
        "supports-backdrop-filter:bg-paper/60",
        // Border - unified with sidebar
        "border-b border-ink/4",
      )}
      style={{ opacity: 0 }}
    >
      {/* ================================================================== */}
      {/* LEFT: Mobile Menu + Dynamic Title Area */}
      {/* ================================================================== */}
      <div className="topbar-element flex min-w-0 flex-1 items-center gap-3">
        {/* Mobile Menu Button */}
        {isMobile && (
          <button
            onClick={onMobileMenuOpen}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-light/60 transition-colors hover:bg-ink/5 hover:text-ink lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" strokeWidth={1.5} />
          </button>
        )}

        {/* Title */}
        <div className="min-w-0">
          <h1
            ref={titleRef}
            className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
          >
            {pageMeta.title}
          </h1>
          {pageMeta.subtitle && (
            <p
              ref={subtitleRef}
              className="mt-px text-[11px] font-medium tracking-wide text-ink-light/40"
            >
              {pageMeta.subtitle}
            </p>
          )}
        </div>
      </div>

      {/* ================================================================== */}
      {/* RIGHT: Actions Area */}
      {/* ================================================================== */}
      <div className="flex items-center gap-1.5">
        {/* Search Bar Removed */}

        {/* Notification Bell - Thin stroke */}
        <button
          ref={bellRef}
          onMouseEnter={(e) => handleIconHover(e.currentTarget, true)}
          onMouseLeave={(e) => handleIconHover(e.currentTarget, false)}
          className={cn(
            "topbar-element relative flex h-7 w-7 items-center justify-center rounded-md",
            "text-ink-light/40 transition-colors",
            "hover:bg-ink/2 hover:text-ink-light/60",
          )}
          aria-label="Notifications"
        >
          <Bell className="h-3.75 w-3.75" strokeWidth={1.25} />
          {/* Badge */}
          <span
            ref={badgeRef}
            className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-orchid-main/80"
            style={{ opacity: 0 }}
          />
        </button>

        {/* Divider */}
        <div className="topbar-element mx-1 h-3.5 w-px bg-ink/3" />

        {/* User Profile */}
        {isHydrated ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                onClick={(e) => handleAvatarClick(e.currentTarget)}
                className={cn(
                  "topbar-element group flex h-7 items-center gap-1.5 rounded-md px-1.5",
                  "transition-colors hover:bg-ink/2",
                  "focus:outline-none focus-visible:ring-1 focus-visible:ring-orchid-main/15",
                )}
              >
                <Avatar className="h-5 w-5">
                  <AvatarImage
                    src={getUserAvatarUrl(user) ?? DEFAULT_AVATAR_URL}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                  />
                  <AvatarFallback className="bg-orchid-main/6 text-[9px] font-semibold text-orchid-main/80">
                    {user.initials}
                  </AvatarFallback>
                </Avatar>

                <div className="hidden items-center gap-1.5 md:flex">
                  <span className="text-[11px] font-medium text-ink">
                    {user.name}
                  </span>
                  <span className="rounded bg-orchid-main/6 px-1.5 py-0.5 text-[9px] font-semibold tracking-wider text-orchid-main/50 uppercase">
                    {roleBadgeLabels[user.role]}
                  </span>
                </div>

                <ChevronDown
                  className="hidden h-2.5 w-2.5 text-ink-light/25 transition-transform duration-200 group-data-[state=open]:rotate-180 md:block"
                  strokeWidth={1.25}
                />
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              align="end"
              sideOffset={6}
              className={cn(
                "w-44 rounded-lg p-1",
                "border border-ink/4 bg-paper/98 backdrop-blur-xl",
                "shadow-sm ring-1 ring-foreground/10",
              )}
            >
              <div className="mb-1 border-b border-ink/3 px-2 pt-1 pb-1.5">
                <p className="text-[11px] font-medium text-ink">{user.name}</p>
                <p className="text-[9px] text-ink-light/40 capitalize">
                  {user.role}
                </p>
              </div>

              <DropdownMenuItem
                onClick={onProfileClick}
                className="rounded-md px-2 py-1.5 text-[11px] focus:bg-ink/2"
              >
                <User
                  className="mr-2 h-3 w-3 text-ink-light/40"
                  strokeWidth={1.25}
                />
                Profile
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={onSettingsClick}
                className="rounded-md px-2 py-1.5 text-[11px] focus:bg-ink/2"
              >
                <Settings
                  className="mr-2 h-3 w-3 text-ink-light/40"
                  strokeWidth={1.25}
                />
                Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator className="my-1 bg-ink/3" />
              <DropdownMenuItem
                onClick={onLogout}
                className="rounded-md px-2 py-1.5 text-[11px] text-rose-500/70 focus:bg-rose-50/30 focus:text-rose-500"
              >
                <LogOut className="mr-2 h-3 w-3" strokeWidth={1.25} />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <button
            onClick={(e) => handleAvatarClick(e.currentTarget)}
            className={cn(
              "topbar-element group flex h-7 items-center gap-1.5 rounded-md px-1.5",
              "transition-colors hover:bg-ink/2",
              "focus:outline-none focus-visible:ring-1 focus-visible:ring-orchid-main/15",
            )}
          >
            <Avatar className="h-5 w-5">
              <AvatarImage
                src={getUserAvatarUrl(user) ?? DEFAULT_AVATAR_URL}
                alt={user.name}
                referrerPolicy="no-referrer"
              />
              <AvatarFallback className="bg-orchid-main/6 text-[9px] font-semibold text-orchid-main/80">
                {user.initials}
              </AvatarFallback>
            </Avatar>
            <div className="hidden items-center gap-1.5 md:flex">
              <span className="text-[11px] font-medium text-ink">
                {user.name}
              </span>
              <span className="rounded bg-orchid-main/6 px-1.5 py-0.5 text-[9px] font-semibold tracking-wider text-orchid-main/50 uppercase">
                {roleBadgeLabels[user.role]}
              </span>
            </div>
            <ChevronDown
              className="hidden h-2.5 w-2.5 text-ink-light/25 md:block"
              strokeWidth={1.25}
            />
          </button>
        )}
      </div>
    </header>
  );
});
