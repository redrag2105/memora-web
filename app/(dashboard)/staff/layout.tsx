"use client";

import type { ReactNode } from "react";
import { DashboardShell } from "@/components/shared/dashboard";
import { mockUser } from "@/components/shared/dashboard/mock-user";

const staffUser = {
  ...mockUser,
  role: "staff" as const,
  name: "Tech Staff",
  initials: "TS",
};

export default function StaffLayout({ children }: { children: ReactNode }) {
  return <DashboardShell user={staffUser}>{children}</DashboardShell>;
}
