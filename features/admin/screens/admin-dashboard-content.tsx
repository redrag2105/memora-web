"use client";

import React from "react";

export interface UserData {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  lastActive: string;
}

export interface SystemHealthData {
  service: string;
  status: string;
  uptime: string;
  latency: string;
}

export interface AuditLogData {
  id: string;
  action: string;
  user: string;
  resource: string;
  timestamp: string;
  severity: string;
}

export interface AdminDashboardStats {
  totalUsers: { value: number; change: number };
  activeDevices: { value: number; change: number };
  apiRequests: { value: string; change: number };
  systemAlerts: { value: number; change: number };
}

export interface AdminDashboardContentProps {
  stats: AdminDashboardStats;
  users: UserData[];
  systemHealth: SystemHealthData[];
  auditLogs?: AuditLogData[];
  onManageUser?: (id: string) => void;
  onSuspendUser?: (id: string) => void;
  onViewAllUsers?: () => void;
  onViewAllLogs?: () => void;
}

export function AdminDashboardContent({
  stats,
  users,
  systemHealth,
  auditLogs,
  onManageUser,
  onSuspendUser,
  onViewAllUsers,
  onViewAllLogs,
}: AdminDashboardContentProps) {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Admin Dashboard</h1>
      <p className="text-sm text-slate-500">Welcome to the administration panel.</p>
    </div>
  );
}
