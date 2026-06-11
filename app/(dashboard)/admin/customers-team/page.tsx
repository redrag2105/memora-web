import { Suspense } from "react";
import { AdminCustomersTeamScreen } from "@/features/admin/screens/admin-customers-team-screen";


export default function CustomersTeamPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <AdminCustomersTeamScreen />
    </Suspense>
  );
}

