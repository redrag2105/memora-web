"use client";

import type { ReactNode } from "react";
import { DashboardShell } from "@/components/shared/dashboard";
import { mockUser } from "@/components/shared/dashboard/mock-user";

export default function ManagerLayout({ children }: { children: ReactNode }) {
  return <DashboardShell user={mockUser}>{children}</DashboardShell>;
}
