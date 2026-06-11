import { Suspense } from "react";
import { AdminAuditLogsScreen } from "@/features/admin/screens/admin-audit-logs-screen";


export default function AdminAuditLogsPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <AdminAuditLogsScreen />
    </Suspense>
  );
}

