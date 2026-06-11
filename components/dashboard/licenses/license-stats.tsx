"use client";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { LicenseKey } from "@/types/license-types";
import { ArrowUpRight, ArrowDownRight, Activity, Users, ShieldAlert, Package } from "lucide-react";

interface LicenseStatsProps {
  licenses: LicenseKey[];
}

export function LicenseStats({ licenses }: LicenseStatsProps) {
  const total = licenses.length;
  const active = licenses.filter(l => l.status === "active").length;
  const used = licenses.filter(l => l.status === "used").length;
  const revoked = licenses.filter(l => l.status === "revoked").length;

  const stats = [
    {
      label: "Total Keys",
      value: total,
      change: "+12%",
      trend: "up",
      icon: Package,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      label: "Active/Available",
      value: active,
      change: "-5%",
      trend: "down",
      icon: Activity,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      label: "Used/Redeemed",
      value: used,
      change: "+8%",
      trend: "up",
      icon: Users,
      color: "text-amber-600",
      bg: "bg-amber-50",
    },
    {
      label: "Revoked",
      value: revoked,
      change: "0%",
      trend: "neutral",
      icon: ShieldAlert,
      color: "text-red-600",
      bg: "bg-red-50",
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat, i) => (
        <Card key={i} className="p-4 border-input hover:border-orchid-main/50 transition-colors">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">{stat.label}</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{stat.value}</h3>
            </div>
            <div className={cn("p-2 rounded-lg", stat.bg)}>
              <stat.icon className={cn("h-5 w-5", stat.color)} />
            </div>
          </div>
          <div className="flex items-center mt-3 text-xs">
            <span
              className={cn(
                "flex items-center font-medium",
                stat.trend === "up" ? "text-emerald-600" : 
                stat.trend === "down" ? "text-red-600" : "text-slate-600"
              )}
            >
              {stat.trend === "up" ? <ArrowUpRight className="mr-1 h-3 w-3" /> : 
               stat.trend === "down" ? <ArrowDownRight className="mr-1 h-3 w-3" /> : null}
              {stat.change}
            </span>
            <span className="text-slate-400 ml-1">from last month</span>
          </div>
        </Card>
      ))}
    </div>
  );
}
