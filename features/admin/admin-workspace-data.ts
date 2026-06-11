export type UserRole = "customer" | "expert" | "manager" | "staff" | "admin";
export type UserStatus = "active" | "banned";

export type PaymentItem = {
  id: string;
  amount: string;
  method: string;
  status: "paid" | "failed" | "refunded";
  date: string;
};

export type ActivityItem = {
  id: string;
  action: string;
  time: string;
};

export type DirectoryUser = {
  id: string;
  name: string;
  email: string;
  avatar: string;
  role: UserRole;
  status: UserStatus;
  lastLogin: string;
  iotDevices: string[];
  paymentHistory: PaymentItem[];
  activityLog: ActivityItem[];
};

export type RoleProfile = {
  key: AccessRole;
  title: string;
  description: string;
  scope: string;
};

export type AccessRole =
  | "admin"
  | "manager"
  | "expert"
  | "guest"
  | "plant-owner"
  | "technical-staff";

export type PermissionModule = {
  key: string;
  label: string;
  sensitive?: boolean;
};

export type PermissionAction = "read" | "write" | "delete";

export type AuditLog = {
  id: string;
  actor: string;
  action: string;
  resource: string;
  resourceType: "license" | "orchid" | "account" | "role" | "iot";
  timestamp: string;
  result: "success" | "failed";
  ipAddress: string;
  device: string;
  description: string;
  raw: Record<string, unknown>;
};

export const roleLabels: Record<UserRole, string> = {
  admin: "Admin",
  manager: "Manager",
  expert: "Expert",
  staff: "Support",
  customer: "Customer",
};

export const roleProfiles: RoleProfile[] = [
  {
    key: "admin",
    title: "Admin",
    description: "Full platform control including security, billing, and infrastructure policies.",
    scope: "Global",
  },
  {
    key: "manager",
    title: "Manager",
    description: "Operational ownership across orders, customer workflows, and revenue controls.",
    scope: "Ops",
  },
  {
    key: "expert",
    title: "Expert",
    description: "Species analysis tools, diagnostics, and recommendation workflows.",
    scope: "Expert",
  },
  {
    key: "guest",
    title: "Guest",
    description: "Read-only visibility for audits, reports, and platform status pages.",
    scope: "Read only",
  },
  {
    key: "plant-owner",
    title: "Plant Owner",
    description: "Portfolio-level access to assigned orchid inventory and lifecycle actions.",
    scope: "Domain",
  },
  {
    key: "technical-staff",
    title: "Technical Staff",
    description: "IoT diagnostics, firmware maintenance, and incident triage workflows.",
    scope: "Engineering",
  },
];

export const permissionModules: PermissionModule[] = [
  { key: "user-directory", label: "User Directory" },
  { key: "orders-finance", label: "Orders & Finance" },
  { key: "orchid-knowledge", label: "Orchid Knowledge Base" },
  { key: "iot-registry", label: "IoT Device Registry" },
  { key: "license-keys", label: "License Keys" },
  { key: "system-data", label: "Delete System Data", sensitive: true },
];

export const permissionActions: PermissionAction[] = ["read", "write", "delete"];

export const initialUsers: DirectoryUser[] = [
  {
    id: "USR-2201",
    name: "Nguyen Anh Minh",
    email: "anhminh@orchidpal.vn",
    avatar: "https://lh3.googleusercontent.com/a/default-user",
    role: "customer",
    status: "active",
    lastLogin: "2 minutes ago",
    iotDevices: ["Hub-OP-28", "Sensor Leaf A2"],
    paymentHistory: [
      { id: "PMT-991", amount: "$129", method: "Visa", status: "paid", date: "2026-03-12" },
      { id: "PMT-985", amount: "$79", method: "Momo", status: "paid", date: "2026-02-26" },
    ],
    activityLog: [
      { id: "ACT-1", action: "Updated greenhouse profile", time: "12m ago" },
      { id: "ACT-2", action: "Connected new humidity sensor", time: "1h ago" },
      { id: "ACT-3", action: "Checked orchid recovery report", time: "3h ago" },
    ],
  },
  {
    id: "USR-2202",
    name: "Dr. Evelyn Vance",
    email: "evelyn.vance@orchidpal.vn",
    avatar: "https://lh3.googleusercontent.com/a/default-user",
    role: "expert",
    status: "active",
    lastLogin: "14 minutes ago",
    iotDevices: ["Expert Console E9"],
    paymentHistory: [
      { id: "PMT-980", amount: "$199", method: "Visa", status: "paid", date: "2026-03-05" },
    ],
    activityLog: [
      { id: "ACT-4", action: "Approved nutrition protocol", time: "9m ago" },
      { id: "ACT-5", action: "Reviewed species anomaly warning", time: "42m ago" },
    ],
  },
  {
    id: "USR-2203",
    name: "Sarah Chen",
    email: "sarah.chen@orchidpal.com",
    avatar: "https://lh3.googleusercontent.com/a/default-user",
    role: "manager",
    status: "active",
    lastLogin: "1 hour ago",
    iotDevices: ["Ops Hub M4", "Temp Cam T7"],
    paymentHistory: [
      { id: "PMT-972", amount: "$340", method: "Stripe", status: "paid", date: "2026-03-01" },
      { id: "PMT-968", amount: "$88", method: "Stripe", status: "refunded", date: "2026-02-20" },
    ],
    activityLog: [
      { id: "ACT-6", action: "Adjusted team discount policy", time: "35m ago" },
      { id: "ACT-7", action: "Rotated manager API token", time: "2h ago" },
    ],
  },
  {
    id: "USR-2204",
    name: "Tran Bao Long",
    email: "long.tran@orchidpal.vn",
    avatar: "https://lh3.googleusercontent.com/a/default-user",
    role: "staff",
    status: "banned",
    lastLogin: "3 days ago",
    iotDevices: ["Warehouse Gateway W3"],
    paymentHistory: [
      { id: "PMT-955", amount: "$59", method: "Cash", status: "failed", date: "2026-02-01" },
    ],
    activityLog: [
      { id: "ACT-8", action: "Triggered stock sync rerun", time: "3d ago" },
      { id: "ACT-9", action: "Viewed failed order queue", time: "3d ago" },
    ],
  },
];

export const auditLogs: AuditLog[] = [
  {
    id: "AUD-301",
    actor: "System Admin",
    action: "Regenerated license access token",
    resource: "LIC-TRIAL-0091",
    resourceType: "license",
    timestamp: "2026-03-14 14:02",
    result: "success",
    ipAddress: "13.229.88.61",
    device: "Chrome on macOS",
    description: "Rotated secret and invalidated old token for trial license.",
    raw: {
      requestId: "req_f92bc1",
      module: "license-keys",
      payload: { keyId: "LIC-TRIAL-0091", rotateSecret: true },
    },
  },
  {
    id: "AUD-302",
    actor: "Dr. Evelyn Vance",
    action: "Updated disease rule confidence",
    resource: "Orchid: Phalaenopsis Alba",
    resourceType: "orchid",
    timestamp: "2026-03-14 13:48",
    result: "success",
    ipAddress: "115.77.92.21",
    device: "Safari on iPad Pro",
    description: "Adjusted confidence score from 0.88 to 0.93.",
    raw: {
      requestId: "req_f931dd",
      module: "orchid-knowledge",
      payload: { speciesId: "SP-88", confidence: 0.93 },
    },
  },
  {
    id: "AUD-303",
    actor: "Sarah Chen",
    action: "Reset password",
    resource: "USR-2201",
    resourceType: "account",
    timestamp: "2026-03-14 12:55",
    result: "success",
    ipAddress: "10.0.1.14",
    device: "Firefox on Linux",
    description: "Triggered secure reset and email notification.",
    raw: {
      requestId: "req_f9211a",
      module: "user-directory",
      payload: { userId: "USR-2201", notifyByEmail: true },
    },
  },
  {
    id: "AUD-304",
    actor: "System",
    action: "Rejected suspicious delete request",
    resource: "Role: Support",
    resourceType: "role",
    timestamp: "2026-03-14 11:43",
    result: "failed",
    ipAddress: "171.248.22.2",
    device: "Unknown device",
    description: "Attempt blocked by policy safety lock.",
    raw: {
      requestId: "req_f91aee",
      module: "system-data",
      payload: { role: "staff", action: "delete", reason: "insufficient_permission" },
    },
  },
  {
    id: "AUD-305",
    actor: "Nguyen Anh Minh",
    action: "Attached new sensor",
    resource: "Sensor Leaf A2",
    resourceType: "iot",
    timestamp: "2026-03-14 10:34",
    result: "success",
    ipAddress: "203.113.42.11",
    device: "Chrome on MacBook Pro",
    description: "Device registered and synced in 2 seconds.",
    raw: {
      requestId: "req_f8fd91",
      module: "iot-registry",
      payload: { sensorId: "Sensor Leaf A2", firmware: "v2.4.0" },
    },
  },
];

export function roleTone(role: UserRole) {
  switch (role) {
    case "admin":
      return "bg-red-50 text-red-600";
    case "manager":
      return "bg-sky-50 text-sky-700";
    case "expert":
      return "bg-orchid-main/10 text-orchid-main";
    case "staff":
      return "bg-amber-50 text-amber-700";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

export function paymentTone(status: PaymentItem["status"]) {
  switch (status) {
    case "paid":
      return "bg-emerald-50 text-emerald-700";
    case "failed":
      return "bg-red-50 text-red-600";
    default:
      return "bg-slate-100 text-slate-600";
  }
}
