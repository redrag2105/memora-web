"use client";

import {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  useCallback,
  ReactNode,
  Suspense,
} from "react";
import { cn } from "@/lib/utils";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import {
  DashboardTopbar,
  type DashboardUser,
  type DashboardRole,
} from "@/components/dashboard/dashboard-topbar";
import { useDashboardAnimations } from "@/components/dashboard/use-dashboard-animations";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";

// Re-export types for consumers
export type { DashboardUser, DashboardRole };

export interface DashboardShellProps {
  children: ReactNode;
  user: DashboardUser;
  onLogout?: () => void;
  onProfileClick?: () => void;
  onSettingsClick?: () => void;
}

const DashboardShellContext = createContext(false);

// ============================================================================
// DASHBOARD SHELL - HOC for consistent layout across roles
// ============================================================================
export function DashboardShell({
  children,
  user,
  onLogout,
  onProfileClick,
  onSettingsClick,
}: DashboardShellProps) {
  // 1. ALL HOOKS MUST BE CALLED AT THE TOP
  const isNestedShell = useContext(DashboardShellContext);

  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const { animateSidebarToggle } = useDashboardAnimations(containerRef);

  // 🛡️ THE FIX: Detect mobile breakpoint AND handle menu closing in one batched event
  useEffect(() => {
    if (isNestedShell) return; // Prevent duplicate listeners

    const checkMobile = () => {
      const mobile = window.innerWidth < 1024; // lg breakpoint
      setIsMobile(mobile);

      // By closing the menu directly in the resize handler, React batches this
      // with setIsMobile, completely eliminating the cascading render!
      if (!mobile) {
        setMobileMenuOpen(false);
      }
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, [isNestedShell]);

  const handleToggle = useCallback(() => {
    if (isMobile) {
      setMobileMenuOpen((prev) => !prev);
    } else {
      setSidebarExpanded((prev) => {
        requestAnimationFrame(() => {
          if (sidebarRef.current) {
            const flipItems = sidebarRef.current.querySelectorAll(".flip-item");
            animateSidebarToggle(flipItems, !prev);
          }
        });
        return !prev;
      });
    }
  }, [animateSidebarToggle, isMobile]);

  // Keyboard shortcut: Ctrl/Cmd + B
  useEffect(() => {
    if (isNestedShell) return; // Prevent duplicate shortcut listeners

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "b") {
        e.preventDefault();
        handleToggle();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleToggle, isNestedShell]);

  // 2. CONDITIONAL RETURN HAPPENS AFTER ALL HOOKS HAVE REGISTERED
  if (isNestedShell) {
    return <>{children}</>;
  }

  // 3. MAIN RENDER
  return (
    <DashboardShellContext.Provider value={true}>
      <div className="min-h-screen bg-paper-dark">
        {/* Desktop Sidebar - Hidden on mobile */}
        <div className="hidden lg:block">
          <Suspense
            fallback={
              <div className="h-screen w-65 border-r border-ink/5 bg-paper" />
            }
          >
            <DashboardSidebar
              ref={sidebarRef}
              isExpanded={sidebarExpanded}
              onToggle={handleToggle}
              user={user}
            />
          </Suspense>
        </div>

        {/* Mobile Sidebar Drawer */}
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetContent
            side="left"
            className="w-72 border-r border-ink/5 p-0"
            showCloseButton={false}
          >
            <SheetHeader className="sr-only">
              <SheetTitle>Navigation Menu</SheetTitle>
              <SheetDescription>
                Access different sections of the dashboard.
              </SheetDescription>
            </SheetHeader>
            <Suspense fallback={<div className="h-screen w-72" />}>
              <DashboardSidebar
                isExpanded={true}
                onToggle={() => setMobileMenuOpen(false)}
                isMobileDrawer
                user={user}
              />
            </Suspense>
          </SheetContent>
        </Sheet>

        {/* Main Content Area */}
        <div
          ref={containerRef}
          className={cn(
            "min-h-screen transition-all duration-300",
            // Desktop margin based on sidebar state
            !isMobile && (sidebarExpanded ? "lg:ml-65" : "lg:ml-18"),
            // Mobile has no margin
            "ml-0",
          )}
        >
          <Suspense
            fallback={
              <div className="h-16 border-b border-ink/5 bg-paper/80" />
            }
          >
            <DashboardTopbar
              user={user}
              isMobile={isMobile}
              onMobileMenuOpen={() => setMobileMenuOpen(true)}
              onLogout={onLogout}
              onProfileClick={onProfileClick}
              onSettingsClick={onSettingsClick}
            />
          </Suspense>

          {/* Page Content */}
          <main className="p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </DashboardShellContext.Provider>
  );
}
