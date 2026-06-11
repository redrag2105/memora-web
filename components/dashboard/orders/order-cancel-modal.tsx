"use client";

import { memo, useRef, useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { AlertTriangle, Loader2 } from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap-setup";

interface OrderCancelModalProps {
  isOpen: boolean;
  orderId: string | null;
  onClose: () => void;
  onConfirm: (orderId: string, reason: string) => Promise<void>;
  onBack?: () => void; // New prop
}

export const OrderCancelModal = memo(function OrderCancelModal({
  isOpen,
  orderId,
  onClose,
  onConfirm,
  onBack, // New prop
}: OrderCancelModalProps & { onBack?: () => void }) {
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  // Animation for the modal content
  useGSAP(() => {
    if (isOpen && containerRef.current) {
      gsap.fromTo(
        containerRef.current.children,
        { opacity: 0, y: 20, scale: 0.95 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.45,
          ease: "back.out(1.5)",
          stagger: 0.08,
          clearProps: "all"
        }
      );

      // Pulse glow effect for the confirm button
      if (confirmBtnRef.current) {
        gsap.to(confirmBtnRef.current, {
          boxShadow: "0 0 0 4px rgba(220, 38, 38, 0.15)",
          repeat: -1,
          yoyo: true,
          duration: 1.5,
          ease: "sine.inOut"
        });
      }
    }
  }, { scope: containerRef, dependencies: [isOpen] });

  const handleBack = useCallback(() => {
    if (!containerRef.current || !onBack) {
      onClose();
      return;
    }

    gsap.to(containerRef.current.children, {
      opacity: 0,
      y: 15,
      scale: 0.98,
      duration: 0.25,
      ease: "power2.in",
      stagger: 0.03,
      onComplete: () => {
        onBack();
      }
    });
  }, [onBack, onClose]);

  const handleConfirm = useCallback(async () => {
    if (!orderId || !reason.trim()) return;
    
    setIsSubmitting(true);
    try {
      await onConfirm(orderId, reason);
      setReason("");
      onClose();
    } catch (error) {
      console.error("Failed to cancel order", error);
    } finally {
      setIsSubmitting(false);
    }
  }, [orderId, reason, onConfirm, onClose]);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleBack()}>
      <DialogContent className="max-w-md bg-white/95 backdrop-blur-md border-ink/8 shadow-2xl p-0 overflow-hidden rounded-2xl outline-none">
        <div ref={containerRef} className="p-6 space-y-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-full bg-red-50 flex items-center justify-center shrink-0">
              <AlertTriangle className="h-6 w-6 text-red-600" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-ink">Cancel Order</DialogTitle>
              <DialogDescription className="text-sm text-slate-500 mt-1">
                Are you sure you want to cancel this order? This action cannot be undone.
              </DialogDescription>
            </div>
          </div>

          <div className="space-y-3">
            <Label htmlFor="cancellation-reason" className="text-sm font-medium text-ink">
              Cancellation Reason <span className="text-red-500">*</span>
            </Label>
            <Textarea
              id="cancellation-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Please provide a reason for cancellation..."
              className="min-h-25 resize-none focus-visible:ring-red-500/20 border-slate-200"
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={handleBack}
              disabled={isSubmitting}
              className="border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl px-6"
            >
              Go Back
            </Button>
            <Button
              ref={confirmBtnRef}
              variant="destructive"
              onClick={handleConfirm}
              disabled={isSubmitting || !reason.trim()}
              className="bg-red-600 hover:bg-red-700 text-white gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Cancelling...
                </>
              ) : (
                "Confirm Cancellation"
              )}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
});
