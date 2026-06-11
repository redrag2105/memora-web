import { Sprout, Cpu, Router, Camera } from "lucide-react";

export type LicenseStatus = "active" | "used" | "revoked" | "expired";

export type LicenseBatchStatus = "generating" | "completed" | "archived";

export interface LicenseKey {
  id: string;
  code: string; // e.g. "ORCH-2024-X8Y2-9A1B"
  batchId: string;
  status: LicenseStatus;
  productType: "starter_kit" | "pro_sensor" | "hub_gateway" | "camera_module";
  createdAt: string;
  activatedAt?: string;
  activatedBy?: {
    userId: string;
    email: string;
  };
  expiresAt?: string;
}

export interface LicenseBatch {
  id: string;
  name: string; // e.g. "Batch Q1-2024 Retail"
  createdAt: string;
  totalKeys: number;
  usedKeys: number;
  status: LicenseBatchStatus;
  productType: LicenseKey["productType"];
}

export const licenseStatusConfig: Record<
  LicenseStatus,
  { label: string; color: string; bgColor: string; dotColor: string }
> = {
  active: {
    label: "Active",
    color: "text-emerald-700",
    bgColor: "bg-emerald-50 border-emerald-100",
    dotColor: "bg-emerald-500",
  },
  used: {
    label: "Used",
    color: "text-blue-700",
    bgColor: "bg-blue-50 border-blue-100",
    dotColor: "bg-blue-500",
  },
  revoked: {
    label: "Revoked",
    color: "text-red-700",
    bgColor: "bg-red-50 border-red-100",
    dotColor: "bg-red-500",
  },
  expired: {
    label: "Expired",
    color: "text-slate-600",
    bgColor: "bg-slate-100 border-slate-200",
    dotColor: "bg-slate-500",
  },
};

export const productTypeConfig: Record<
  LicenseKey["productType"],
  { label: string; icon: React.ComponentType<{ className?: string }>; color: string }
> = {
  starter_kit: {
    label: "Starter Kit",
    icon: Sprout,
    color: "text-emerald-600 bg-emerald-100/50 border-emerald-200",
  },
  pro_sensor: {
    label: "Pro Sensor",
    icon: Cpu,
    color: "text-amber-600 bg-amber-100/50 border-amber-200",
  },
  hub_gateway: {
    label: "IoT Hub",
    icon: Router,
    color: "text-blue-600 bg-blue-100/50 border-blue-200",
  },
  camera_module: {
    label: "Cam Module",
    icon: Camera,
    color: "text-purple-600 bg-purple-100/50 border-purple-200",
  },
};

export type LicenseSortField = "createdAt" | "status" | "productType";
