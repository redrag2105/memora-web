import { AccountWorkspaceLoading } from "@/components/account/profile/account-workspace-loading";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";

export default function Loading() {
  return <AccountWorkspaceLoading consultationEnabled={isAccountConsultationEnabled()} />;
}
