import { notFound, redirect } from "next/navigation";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";

export const dynamic = "force-dynamic";

export default function AccountConsultationPage() {
  if (!isAccountConsultationEnabled()) notFound();
  redirect("/consultation?view=account");
}
