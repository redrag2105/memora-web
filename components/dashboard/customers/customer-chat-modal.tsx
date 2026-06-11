"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import type { Customer } from "@/types/customer-types";

interface CustomerChatModalProps {
  isOpen: boolean;
  customer: Customer | null;
  onClose: () => void;
}

export const CustomerChatModal = ({
  isOpen,
  customer,
  onClose,
}: CustomerChatModalProps) => {
  if (!customer) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Contact {customer.name}</DialogTitle>
          <DialogDescription>
            Send a message to {customer.email}.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <Textarea placeholder="Type your message here." />
        </div>
        <Button onClick={onClose}>Send Message</Button>
      </DialogContent>
    </Dialog>
  );
};
