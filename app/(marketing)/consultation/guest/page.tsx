import { notFound, redirect } from "next/navigation";
import { isGuestConsultationEnabled } from "@/server/guest/config";

export const dynamic = "force-dynamic";

export default function GuestConsultationPage() {
  if (!isGuestConsultationEnabled()) notFound();
  redirect("/consultation?view=guest");
}
