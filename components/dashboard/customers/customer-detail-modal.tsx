"use client";

import { memo, useRef } from "react";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { UnifiedBadge } from "@/components/shared/UnifiedBadge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Mail,
  Phone,
  Calendar,
  MapPin,
  ShoppingBag,
  CreditCard,
  MessageSquare,
  CheckCircle2,
  X
} from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import type { Customer } from "@/types/customer-types";
import { customerStatusConfig } from "@/types/customer-types";

interface CustomerDetailModalProps {
  isOpen: boolean;
  customer: Customer | null;
  onClose: () => void;
  onStatusChange?: (id: string, status: Customer["status"]) => void;
  onContact?: (customer: Customer) => void;
}

export const CustomerDetailModal = memo(function CustomerDetailModal({
  isOpen,
  customer,
  onClose,
  onStatusChange,
  onContact,
}: CustomerDetailModalProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  

  // Animation
  useGSAP(() => {
    if (isOpen && customer && contentRef.current) {
      gsap.fromTo(
        contentRef.current,
        { opacity: 0, scale: 0.95, y: 10 },
        { opacity: 1, scale: 1, y: 0, duration: 0.4, ease: "power3.out" }
      );
    }
  }, { scope: contentRef, dependencies: [isOpen, !!customer] });

  if (!customer) return null;

  const statusConfig = customerStatusConfig[customer.status];

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="sm:max-w-[900px] max-w-[96vw] max-h-[92vh] bg-paper border-foreground/10 p-0 overflow-hidden shadow-[0_4px_20px_-2px_rgba(20,40,29,0.05)] rounded-xl outline-none">
        <DialogTitle className="sr-only">Customer Details</DialogTitle>
        <DialogDescription className="sr-only">Details for {customer.name}</DialogDescription>

        <div ref={contentRef} className="flex flex-col relative overflow-y-auto">
          {/* Header Banner */}
          <div className="h-32 bg-gradient-to-r from-orchid-main/10 to-blue-50/50 w-full absolute top-0 left-0 z-0" />
          
          <button
            onClick={onClose}
            className="absolute top-4 right-4 z-30 p-2 rounded-full bg-white/50 hover:bg-white text-slate-500 hover:text-ink transition-colors"
            aria-label="Close customer detail"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="px-8 pt-20 pb-8 relative z-10">
            <div className="flex justify-between items-end mb-6">
              <div className="flex items-end gap-5">
                <Avatar className="h-24 w-24 border-4 border-white shadow-lg rounded-2xl">
                  <AvatarImage src={customer.avatar} alt={customer.name} />
                  <AvatarFallback className="bg-orchid-main/10 text-orchid-main text-2xl font-bold rounded-2xl">
                    {customer.name.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="pb-1">
                  <h2 className="text-2xl font-bold text-ink mb-1">{customer.name}</h2>
                  <div className="flex items-center gap-2 text-sm text-slate-500">
                    <Mail className="h-3.5 w-3.5" />
                    {customer.email}
                  </div>
                </div>
              </div>
              <div>
                <UnifiedBadge kind="status" value={customer.status}>
                  <span className="inline-flex items-center gap-1.5">
                    <span className={cn("h-1.5 w-1.5 rounded-full", statusConfig.dotColor)} />
                    {statusConfig.label}
                  </span>
                </UnifiedBadge>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-8 mb-8">
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Contact Info</h3>
                <div className="space-y-3">
                  <div className="flex items-center gap-3 text-sm text-slate-600">
                    <Phone className="h-4 w-4 text-slate-400" />
                    {customer.phone || "No phone number"}
                  </div>
                  <div className="flex items-center gap-3 text-sm text-slate-600">
                    <MapPin className="h-4 w-4 text-slate-400" />
                    {customer.location || "Unknown location"}
                  </div>
                  <div className="flex items-center gap-3 text-sm text-slate-600">
                    <Calendar className="h-4 w-4 text-slate-400" />
                    Joined {formatDate(customer.joinDate)}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Activity Stats</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div className="flex items-center gap-2 text-slate-500 text-xs mb-1">
                      <ShoppingBag className="h-3.5 w-3.5" /> Total Orders
                    </div>
                    <p className="text-lg font-bold text-ink">{customer.totalOrders}</p>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div className="flex items-center gap-2 text-slate-500 text-xs mb-1">
                      <CreditCard className="h-3.5 w-3.5" /> Total Spent
                    </div>
                    <p className="text-lg font-bold text-ink">{formatCurrency(customer.totalSpent)}</p>
                  </div>
                </div>
                {customer.lastOrderDate && (
                  <div className="text-xs text-slate-500 text-right">
                    Last order: {formatDate(customer.lastOrderDate)}
                  </div>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end pt-6 border-t border-slate-100">
                <Button
                  className="bg-orchid-main text-white rounded-xl gap-2 shadow-sm"
                  onClick={() => onContact?.(customer)}
                >
                  <MessageSquare className="h-4 w-4" /> Contact
                </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
});
