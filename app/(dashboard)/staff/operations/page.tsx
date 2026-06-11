import { Suspense } from "react";
import { RemoteOperationsScreen } from "@/features/staff/screens/remote-operations-screen";


export default function StaffOperationsPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <RemoteOperationsScreen />
    </Suspense>
  );
}

