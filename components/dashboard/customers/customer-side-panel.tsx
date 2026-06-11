"use client";

import { memo, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { X, Mail, Phone, Calendar, MapPin, ShoppingBag, CreditCard, MessageSquare } from "lucide-react";
import { UnifiedBadge } from "@/components/shared/UnifiedBadge";
import type { Customer } from "@/types/customer-types";
import { customerStatusConfig } from "@/types/customer-types";

interface CustomerSidePanelProps {
  wrapperRef: RefObject<HTMLDivElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  panelMode: null | "detail";
  selectedCustomer: Customer | null;
  onClose: () => void;
  onStatusChange?: (id: string, status: Customer["status"]) => void;
  onContact?: (customer: Customer) => void;
}

export const CustomerSidePanel = memo(function CustomerSidePanel({
  wrapperRef,
  contentRef,
  panelMode,
  selectedCustomer,
  onClose,
  onStatusChange,
  onContact,
}: CustomerSidePanelProps) {
  if (!selectedCustomer) return null;

  // debug
  // eslint-disable-next-line no-console
  console.log("CustomerSidePanel render", { id: selectedCustomer.id });

  const statusConfig = customerStatusConfig[selectedCustomer.status];

  const formatDate = (dateString?: string) => {
    if (!dateString) return "-";
    return new Date(dateString).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  };

  return (
    <div
      ref={wrapperRef}
      className="sticky top-24 h-[calc(100vh-110px)] w-0 shrink-0 self-start overflow-hidden pb-6 will-change-[width]"
    >
      <div ref={contentRef} className="h-full w-115 opacity-0 flex">
        <Card className="flex h-full flex-col border-ink/6 bg-white/95 shadow-lg">
          <div className="flex items-start justify-between gap-4 border-b border-ink/6 px-6 py-5">
            <div>
              <CardTitle className="flex items-center gap-3 text-[22px] leading-tight tracking-tight text-ink sm:text-2xl">
                Customer detail
              </CardTitle>
              <CardDescription className="mt-1 text-sm text-ink-light/80">Inspect customer activity and contact</CardDescription>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 rounded-xl text-ink-light"
              onClick={onClose}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <CardContent className="min-h-0 flex-1 overflow-y-auto p-3">
            <div className="px-4 py-3">
              <div className="flex items-center gap-4">
                <Avatar className="h-20 w-20 border-2 border-white shadow">
                  <AvatarImage src={selectedCustomer.avatar} alt={selectedCustomer.name} />
                  <AvatarFallback className="bg-orchid-main/10 text-orchid-main">{selectedCustomer.name.slice(0,2).toUpperCase()}</AvatarFallback>
                </Avatar>
                <div>
                  <div className="text-lg font-semibold text-ink">{selectedCustomer.name}</div>
                  <div className="flex items-center gap-2 text-sm text-slate-500 mt-1">
                    <Mail className="h-3.5 w-3.5" /> {selectedCustomer.email}
                  </div>
                </div>
                <div className="ml-auto">
                  <UnifiedBadge kind="status" value={selectedCustomer.status}>
                    <span className={cn("inline-flex items-center gap-2")}>{statusConfig.label}</span>
                  </UnifiedBadge>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mt-6">
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase text-slate-400">Contact</h4>
                  <div className="text-sm text-slate-600 flex items-center gap-2"><Phone className="h-4 w-4 text-slate-400" />{selectedCustomer.phone || "No phone"}</div>
                  <div className="text-sm text-slate-600 flex items-center gap-2"><MapPin className="h-4 w-4 text-slate-400" />{selectedCustomer.location || "Unknown"}</div>
                  <div className="text-sm text-slate-600 flex items-center gap-2"><Calendar className="h-4 w-4 text-slate-400" />Joined {formatDate(selectedCustomer.joinDate)}</div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase text-slate-400">Activity</h4>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div className="text-xs text-slate-500">Total Orders</div>
                    <div className="text-lg font-bold text-ink">{selectedCustomer.totalOrders ?? 0}</div>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div className="text-xs text-slate-500">Total Spent</div>
                    <div className="text-lg font-bold text-ink">${(selectedCustomer.totalSpent ?? 0).toFixed(2)}</div>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <p className="text-sm text-ink-light/85">{(selectedCustomer as any)?.notes || "No notes available."}</p>
              </div>
            </div>
          </CardContent>

          <div className="flex shrink-0 gap-3 border-t border-ink/6 px-6 py-5 bg-white/50 backdrop-blur-sm">
            <Button className="flex-1 rounded-2xl bg-orchid-main hover:bg-orchid-dark" onClick={() => onContact?.(selectedCustomer)}>
              <MessageSquare className="mr-2 h-4 w-4" /> Contact
            </Button>
            <Button variant="outline" className="rounded-2xl" onClick={() => onStatusChange?.(selectedCustomer.id, selectedCustomer.status)}>
              Change Status
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
});

export default CustomerSidePanel;
