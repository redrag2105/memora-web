// ============================================================================
// SHARED DASHBOARD COMPONENTS - Role-agnostic, props-driven
// ============================================================================

// Stat Card
export { StatCard, StatIcons } from "./stat-card";
export type { StatCardData, StatCardProps } from "./stat-card";

// Quick Actions
export { QuickActionsGrid, ActionIcons, AccentColors } from "./quick-actions";
export type { QuickAction, QuickActionsGridProps } from "./quick-actions";

// Dashboard Shell (HOC)
export { DashboardShell } from "./dashboard-shell";
export type { DashboardShellProps, DashboardUser, DashboardRole } from "./dashboard-shell";

// Filter components moved to components/shared/filters/ and SearchBar
// Use FiltersBar, SortOrderSelect and SearchBar from their new locations.
