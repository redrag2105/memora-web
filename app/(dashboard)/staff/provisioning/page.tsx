import { Suspense } from "react";
import { MappingProvisioningScreen } from "@/features/staff/screens/mapping-provisioning-screen";


export default function ProvisioningPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <MappingProvisioningScreen />
    </Suspense>
  );
}

