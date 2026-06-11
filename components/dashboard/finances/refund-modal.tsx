"use client";

import { memo, useState, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RotateCcw, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { Transaction } from "@/types/finance-types";

// ============================================================================
// FORMAT HELPERS
// ============================================================================
const formatVND = (value: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
    Math.abs(value)
  );

// ============================================================================
// REFUND MODAL
// ============================================================================
export interface RefundModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction: Transaction | null;
  onSuccess?: () => void;
}

export const RefundModal = memo(function RefundModal({
  open,
  onOpenChange,
  transaction,
  onSuccess,
}: RefundModalProps) {
  const [refundAmount, setRefundAmount] = useState("");
  const [refundMethod, setRefundMethod] = useState("original");
  const [reason, setReason] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const maxAmount = transaction ? Math.abs(transaction.amount) : 0;

  const handleSubmit = useCallback(async () => {
    if (!transaction) return;

    const amount = Number(refundAmount);
    if (!amount || amount <= 0 || amount > maxAmount) {
      toast.error("Please enter a valid refund amount");
      return;
    }

    if (!reason.trim()) {
      toast.error("Please provide a reason for the refund");
      return;
    }

    setIsProcessing(true);

    // Simulate API call
    await new Promise((r) => setTimeout(r, 1500));

    toast.success(`Refund of ${formatVND(amount)} processed successfully`);
    setIsProcessing(false);
    setRefundAmount("");
    setReason("");
    setRefundMethod("original");
    onSuccess?.();
  }, [transaction, refundAmount, maxAmount, reason, onSuccess]);

  if (!transaction) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl border-ink/4 bg-paper/98 backdrop-blur-xl">
        <DialogTitle className="flex items-center gap-2 font-serif text-lg font-bold text-ink">
          <RotateCcw className="h-5 w-5 text-red-500" />
          Refund Transaction
        </DialogTitle>
        <DialogDescription className="text-sm text-ink-light/60">
          Process a refund for {transaction.transactionId}
        </DialogDescription>

        {/* Warning */}
        <div className="flex items-start gap-3 rounded-xl bg-amber-50 p-3 border border-amber-200/50">
          <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
          <p className="text-xs text-amber-700 leading-relaxed">
            This action cannot be undone. The refund will be processed to the
            customer&apos;s original payment method. Maximum refundable amount:{" "}
            <strong>{formatVND(maxAmount)}</strong>
          </p>
        </div>

        {/* Form */}
        <div className="space-y-4 mt-2">
          {/* Amount */}
          <div className="space-y-2">
            <Label htmlFor="refund-amount" className="text-xs font-semibold text-ink-light/70">
              Refund Amount (VND)
            </Label>
            <Input
              id="refund-amount"
              type="number"
              placeholder="0"
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
              max={maxAmount}
              min={0}
              className="h-10 rounded-xl bg-white/60 border-slate-200/60"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRefundAmount(String(maxAmount))}
                className="text-xs text-orchid-main hover:text-orchid-deep font-medium"
              >
                Full refund ({formatVND(maxAmount)})
              </button>
            </div>
          </div>

          {/* Method */}
          <div className="space-y-2">
            <Label htmlFor="refund-method" className="text-xs font-semibold text-ink-light/70">
              Refund Method
            </Label>
            <Select value={refundMethod} onValueChange={setRefundMethod}>
              <SelectTrigger className="h-10 rounded-xl bg-white/60 border-slate-200/60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="original">Original Payment Method</SelectItem>
                <SelectItem value="bank">Bank Transfer</SelectItem>
                <SelectItem value="wallet">E-Wallet</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Reason */}
          <div className="space-y-2">
            <Label htmlFor="refund-reason" className="text-xs font-semibold text-ink-light/70">
              Reason
            </Label>
            <Textarea
              id="refund-reason"
              placeholder="Provide a reason for this refund..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              className="rounded-xl bg-white/60 border-slate-200/60 resize-none"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 mt-4">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="rounded-xl border-slate-200/50"
            disabled={isProcessing}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isProcessing || !refundAmount || !reason.trim()}
            className="rounded-xl bg-red-600 hover:bg-red-700 text-white gap-2"
          >
            {isProcessing ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Processing...
              </>
            ) : (
              <>
                <RotateCcw className="h-4 w-4" />
                Process Refund
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
});
