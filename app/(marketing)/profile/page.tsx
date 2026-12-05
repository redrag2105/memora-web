import { GuestProfile } from "@/components/account/guest-profile";
import { getAccountConfig } from "@/server/account/config";

export const dynamic = "force-dynamic";

export default function ProfilePage() {
  return <GuestProfile accountEnabled={Boolean(getAccountConfig())} />;
}
