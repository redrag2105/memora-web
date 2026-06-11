"use client";

import type { ReactNode } from "react";
import { DashboardShell } from "@/components/shared/dashboard";
import { mockUser } from "@/components/shared/dashboard/mock-user";

const adminUser = {
  ...mockUser,
  role: "admin" as const,
  name: "System Admin",
  initials: "SA",
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <DashboardShell user={adminUser}>{children}</DashboardShell>;
}
