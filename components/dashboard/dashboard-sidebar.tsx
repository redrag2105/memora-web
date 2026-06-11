"use client";

import { useState, forwardRef, memo, useCallback } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Home,
  Package,
  ShoppingBag,
  Users,
  Key,
  MapPin,
  ChevronDown,
  PanelLeftClose,
  PanelLeft,
  MessageCircle,
  Wallet,
  Leaf,
  CalendarCheck,
  Shield,
  Smartphone,
  ScrollText,
  type LucideIcon,
} from "lucide-react";

// ============================================================================
// TYPES
// ============================================================================
type DashboardRole = "admin" | "manager" | "staff" | "expert";

interface DashboardUser {
  name: string;
  initials: string;
  avatar?: string;
  image?: string;
  picture?: string;
  role: DashboardRole;
}

// ============================================================================
// NAVIGATION STRUCTURE
// ============================================================================
interface NavItem {
  title: string;
  href?: string;
  icon: LucideIcon;
  children?: { title: string; href: string }[];
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const managerNavGroups: NavGroup[] = [
  {
    title: "Overview",
    items: [{ title: "Dashboard", href: "/manager", icon: Home }],
  },
  {
    title: "Commerce",
    items: [
      { title: "Products", href: "/manager/products", icon: Package },
      {
        title: "Orders",
        icon: ShoppingBag,
        children: [
          { title: "All Orders", href: "/manager/orders" },
          { title: "Pending", href: "/manager/orders?status=PENDING" },
        ],
      },
      // { title: "Customers", href: "/manager/customers", icon: Users },
      // { title: "Contact", href: "/manager/contact", icon: MessageCircle },
    ],
  },
  {
    title: "Finances",
    items: [
      {
        title: "Finances",
        icon: Wallet,
        children: [
          // { title: "Overview", href: "/manager/finances/overview" },
          { title: "Transactions", href: "/manager/finances/transactions" },
        ],
      },
    ],
  },
  // {
  //   title: "Operations",
  //   items: [
  //     {
  //       title: "License Keys",
  //       icon: Key,
  //       href: "/manager/licenses",
  //     },
  //   ],
  // },
];

const expertNavGroups: NavGroup[] = [
  {
    title: "Species Workspace",
    items: [
      { title: "Species Library", href: "/expert", icon: Leaf },
      { title: "Booking", href: "/expert/booking", icon: CalendarCheck },
    ],
  },
];

const staffNavGroups: NavGroup[] = [
  {
    title: "Technical Operations",
    items: [
      { title: "Device Fleet", href: "/staff/fleet", icon: Smartphone },
      {
        title: "Mapping & Provisioning",
        href: "/staff/provisioning",
        icon: MapPin,
      },
      { title: "Remote Operations", href: "/staff/operations", icon: Shield },
      {
        title: "System Logs & Security",
        href: "/staff/logs",
        icon: ScrollText,
      },
    ],
  },
];

const adminNavGroups: NavGroup[] = [
  {
    title: "Admin Workspace",
    items: [
      { title: "Customers & Team", href: "/admin/customers-team", icon: Users },
      {
        title: "Roles & Permissions",
        href: "/admin/roles-permissions",
        icon: Shield,
      },
      { title: "Audit Logs", href: "/admin/audit-logs", icon: ScrollText },
    ],
  },
];

const navGroupsByRole: Record<DashboardRole, NavGroup[]> = {
  admin: adminNavGroups,
  manager: managerNavGroups,
  staff: staffNavGroups,
  expert: expertNavGroups,
};

const homeHrefByRole: Record<DashboardRole, string> = {
  admin: "/admin/customers-team",
  manager: "/manager",
  staff: "/staff/fleet",
  expert: "/expert",
};

// ============================================================================
// SIDEBAR HEADER
// ============================================================================
interface SidebarHeaderProps {
  isExpanded: boolean;
  onToggle: () => void;
  homeHref: string;
}

const SidebarHeader = memo(function SidebarHeader({
  isExpanded,
  onToggle,
  homeHref,
}: SidebarHeaderProps) {
  return (
    <div
      className={cn(
        "flex h-18 items-center border-b border-ink/4 px-5",
        isExpanded ? "justify-between" : "justify-center",
      )}
    >
      {/* Brand */}
      <Link href={homeHref} className="flex items-center gap-2.5">
        {/* Orchid asterisk mark */}
        <span className="text-2xl leading-none font-bold text-orchid-main">
          *
        </span>
        {isExpanded && (
          <span className="font-sans text-[15px] font-semibold tracking-tight text-ink">
            OrchidPal
          </span>
        )}
      </Link>

      {/* Toggle button */}
      {isExpanded && (
        <button
          onClick={onToggle}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-light/60 transition-colors hover:bg-ink/5 hover:text-ink"
          aria-label="Collapse sidebar"
        >
          <PanelLeftClose className="h-4 w-4" strokeWidth={1.5} />
        </button>
      )}
    </div>
  );
});

// ============================================================================
// SIDEBAR FOOTER
// ============================================================================
interface SidebarFooterProps {
  isExpanded: boolean;
  onToggle: () => void;
}

const SidebarFooter = memo(function SidebarFooter({
  isExpanded,
  onToggle,
}: SidebarFooterProps) {
  if (isExpanded) return null;

  return (
    <div className="border-t border-ink/4 p-3">
      <Tooltip delayDuration={0}>
        <TooltipTrigger asChild>
          <button
            onClick={onToggle}
            className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl text-ink-light/60 transition-colors hover:bg-ink/5 hover:text-ink"
            aria-label="Expand sidebar"
          >
            <PanelLeft className="h-4.5 w-4.5" strokeWidth={1.5} />
          </button>
        </TooltipTrigger>
        <TooltipContent side="right" sideOffset={12}>
          Expand
        </TooltipContent>
      </Tooltip>
    </div>
  );
});

// ============================================================================
// NAV ITEM COMPONENT
// ============================================================================
interface NavItemComponentProps {
  item: NavItem;
  isExpanded: boolean;
  isActive: boolean;
  isGroupActive: boolean;
  isItemExpanded: boolean;
  onToggleExpand: () => void;
  checkActive: (href: string) => boolean;
}

const NavItemComponent = memo(function NavItemComponent({
  item,
  isExpanded,
  isActive,
  isGroupActive,
  isItemExpanded,
  onToggleExpand,
  checkActive,
}: NavItemComponentProps) {
  const Icon = item.icon;
  const hasChildren = item.children && item.children.length > 0;

  // Collapsed state - icon only
  if (!isExpanded) {
    return (
      <Tooltip delayDuration={0}>
        <TooltipTrigger asChild>
          <Link
            href={item.href || item.children?.[0]?.href || "#"}
            className={cn(
              "mx-auto flex h-10 w-10 items-center justify-center rounded-xl",
              "transition-colors duration-150",
              isGroupActive
                ? "bg-orchid-main/8 text-orchid-main"
                : "text-black hover:bg-ink/4 hover:text-black/80",
            )}
          >
            <Icon className="h-4.5 w-4.5" strokeWidth={1.5} />
          </Link>
        </TooltipTrigger>
        <TooltipContent side="right" sideOffset={12} className="font-medium">
          {item.title}
        </TooltipContent>
      </Tooltip>
    );
  }

  // Expanded state with children
  if (hasChildren) {
    return (
      <div>
        <button
          onClick={onToggleExpand}
          className={cn(
            "relative flex w-full items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5",
            "transition-colors duration-150",
            isGroupActive
              ? "text-orchid-main"
              : "text-black hover:bg-ink/3 hover:text-black/80",
          )}
        >
          {/* Vertical accent line for active group */}
          <span
            className={cn(
              "absolute inset-y-0 left-0",
              isGroupActive ? "w-px bg-orchid-main" : "w-0",
            )}
          />

          <Icon className="h-4.5 w-4.5 shrink-0" strokeWidth={1.5} />
          <span className="flex-1 text-left text-[13px] font-semibold tracking-tight">
            {item.title}
          </span>
          <ChevronDown
            className={cn(
              "h-4 w-4 text-ink-light/50 transition-transform duration-200",
              isItemExpanded && "rotate-180",
            )}
            strokeWidth={1.5}
          />
        </button>

        {/* Submenu */}
        <div
          className={cn(
            "overflow-hidden transition-all duration-200",
            isItemExpanded ? "max-h-48 opacity-100" : "max-h-0 opacity-0",
          )}
        >
          <div className="mt-1 ml-7.5 space-y-0.5 border-l border-ink/8 pl-3">
            {item.children?.map((child) => (
              <Link
                key={child.href}
                href={child.href}
                className={cn(
                  "relative block overflow-hidden rounded-lg px-3 py-2 text-[13px]",
                  "transition-colors duration-150",
                  checkActive(child.href)
                    ? "bg-orchid-main/6 font-bold text-orchid-main"
                    : "text-black hover:bg-ink/3 hover:text-black/80",
                )}
              >
                <span
                  className={cn(
                    "absolute inset-y-0 left-0",
                    checkActive(child.href) ? "w-px bg-orchid-main" : "w-0",
                  )}
                />
                <span className="relative">{child.title}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Expanded state - single item
  return (
    <Link
      href={item.href || "#"}
      className={cn(
        "relative flex items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5",
        "transition-colors duration-150",
        isActive
          ? "bg-orchid-main/8 text-orchid-main"
          : "text-black hover:bg-ink/3 hover:text-black/80",
      )}
    >
      <span
        className={cn(
          "absolute inset-y-0 left-0",
          isActive ? "w-px bg-orchid-main" : "w-0",
        )}
      />
      <Icon className="h-4.5 w-4.5 shrink-0" strokeWidth={1.5} />
      <span
        className={cn(
          "text-[13px] tracking-tight",
          isActive ? "font-bold" : "font-medium",
        )}
      >
        {item.title}
      </span>
    </Link>
  );
});

// ============================================================================
// MAIN SIDEBAR COMPONENT
// ============================================================================
interface DashboardSidebarProps {
  isExpanded: boolean;
  onToggle: () => void;
  isMobileDrawer?: boolean;
  user?: DashboardUser;
}

export const DashboardSidebar = forwardRef<HTMLElement, DashboardSidebarProps>(
  ({ isExpanded, onToggle, isMobileDrawer = false, user }, ref) => {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [expandedItems, setExpandedItems] = useState<string[]>([]);
    const role = user?.role ?? "manager";
    const navGroups = navGroupsByRole[role] ?? managerNavGroups;
    const homeHref = homeHrefByRole[role] ?? "/manager";

    const toggleExpanded = useCallback((title: string) => {
      setExpandedItems((prev) =>
        prev.includes(title)
          ? prev.filter((t) => t !== title)
          : [...prev, title],
      );
    }, []);

    const isActive = useCallback(
      (href: string) => {
        const [hrefPath, hrefQuery] = href.split("?");

        if (pathname !== hrefPath) return false;

        const currentStatus = searchParams.get("status");

        if (hrefQuery) {
          const hrefParams = new URLSearchParams(hrefQuery);
          const expectedStatus = hrefParams.get("status");
          return currentStatus === expectedStatus;
        }
        return !currentStatus;
      },
      [pathname, searchParams],
    );

    const isGroupActive = useCallback(
      (item: NavItem) => {
        if (item.href) return isActive(item.href);
        return item.children?.some((child) => isActive(child.href)) ?? false;
      },
      [isActive],
    );

    return (
      <aside
        ref={ref}
        className={cn(
          "flex h-screen flex-col overflow-hidden",
          "bg-paper/80 backdrop-blur-xl supports-backdrop-filter:bg-paper/60",
          "border-r border-ink/4",
          "transition-[width] duration-300 ease-out",
          isMobileDrawer
            ? "w-full"
            : cn("fixed top-0 left-0 z-40", isExpanded ? "w-65" : "w-18"),
        )}
      >
        {/* Header */}
        <SidebarHeader
          isExpanded={isExpanded}
          onToggle={onToggle}
          homeHref={homeHref}
        />

        {/* Navigation */}
        <ScrollArea className="min-h-0 flex-1 px-3" hideScrollbar>
          <nav className="space-y-6 py-4">
            {navGroups.map((group) => (
              <div key={group.title}>
                {/* Group title */}
                {isExpanded && (
                  <div className="mb-2 px-3">
                    <span className="text-[11px] font-medium tracking-widest text-ink-light/50 uppercase">
                      {group.title}
                    </span>
                  </div>
                )}

                {/* Items */}
                <ul className="space-y-0.5">
                  {group.items.map((item) => (
                    <li key={item.title}>
                      <NavItemComponent
                        item={item}
                        isExpanded={isExpanded}
                        isActive={item.href ? isActive(item.href) : false}
                        isGroupActive={isGroupActive(item)}
                        isItemExpanded={
                          expandedItems.includes(item.title) ||
                          isGroupActive(item)
                        }
                        onToggleExpand={() => toggleExpanded(item.title)}
                        checkActive={isActive}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </ScrollArea>

        {/* Footer */}
        <SidebarFooter isExpanded={isExpanded} onToggle={onToggle} />
      </aside>
    );
  },
);

DashboardSidebar.displayName = "DashboardSidebar";
