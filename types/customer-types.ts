// ============================================================================
// CUSTOMER TYPES - Manager Dashboard
// ============================================================================

export type CustomerStatus = "active" | "inactive" | "banned";

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatar?: string;
  status: CustomerStatus;
  totalOrders: number;
  totalSpent: number;
  lastOrderDate?: string;
  joinDate: string;
  location?: string;
}

export type CustomerSortField = "name" | "totalSpent" | "totalOrders" | "joinDate" | "lastOrderDate";
export type SortOrder = "asc" | "desc";

// ============================================================================
// STATUS DISPLAY CONFIG
// ============================================================================
export const customerStatusConfig: Record<
  CustomerStatus,
  { label: string; color: string; bgColor: string; dotColor: string }
> = {
  active: {
    label: "Active",
    color: "text-emerald-700",
    bgColor: "bg-emerald-50",
    dotColor: "bg-emerald-500",
  },
  inactive: {
    label: "Inactive",
    color: "text-slate-600",
    bgColor: "bg-slate-100",
    dotColor: "bg-slate-400",
  },
  banned: {
    label: "Banned",
    color: "text-red-700",
    bgColor: "bg-red-50",
    dotColor: "bg-red-500",
  },
};
