"use client";

import type { ReactNode } from "react";
import { DashboardShell } from "@/components/shared/dashboard";
import { mockExpertUser } from "./mock-data";

interface ExpertShellProps {
  children: ReactNode;
}

export function ExpertShell({ children }: ExpertShellProps) {
  return <DashboardShell user={mockExpertUser}>{children}</DashboardShell>;
}