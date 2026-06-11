"use client";

import { TooltipProvider } from "@/components/ui/tooltip";
import GlobalTransactionDrawer from "@/components/dashboard/finances/global-transaction-drawer";
import GlobalOrderModal from "@/components/dashboard/orders/global-order-modal";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <TooltipProvider>
      {children}
      <GlobalTransactionDrawer />
      <GlobalOrderModal />
    </TooltipProvider>
  );
}
