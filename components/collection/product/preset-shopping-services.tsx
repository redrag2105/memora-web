"use client";

import { ArrowDown, ArrowUpRight, Copy, Mail, MessageCircle, Phone } from "lucide-react";
import { useEffect, useState, type RefObject } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { formatVND } from "@/lib/formatters";
import styles from "./preset-product.module.css";

export type PresetContactChannels = { phone?: string; email?: string; onlineConsultation?: boolean };

export function MobilePurchaseJump({ ticket, total, caption, paused }: {
  ticket: RefObject<HTMLElement | null>; total?: number; caption: string; paused: boolean;
}) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const target = ticket.current;
    if (!target) return;
    const mobile = window.matchMedia("(max-width: 959px)");
    const viewport = window.visualViewport;
    let frame = 0;
    const update = () => {
      const editing = document.activeElement instanceof HTMLElement && document.activeElement.matches(
        "textarea, [contenteditable=true], input:not([type=radio]):not([type=checkbox])");
      const keyboard = viewport && (viewport.height < window.innerHeight * .8 || viewport.scale > 1.1);
      setVisible(mobile.matches && !editing && !keyboard && target.getBoundingClientRect().top >= window.innerHeight);
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    const observer = new IntersectionObserver(schedule);
    observer.observe(target);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    viewport?.addEventListener("resize", schedule);
    document.addEventListener("focusin", schedule);
    document.addEventListener("focusout", schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      viewport?.removeEventListener("resize", schedule);
      document.removeEventListener("focusin", schedule);
      document.removeEventListener("focusout", schedule);
    };
  }, [ticket]);
  return <div className={styles.mobilePurchase} data-visible={visible && !paused && total !== undefined}>
    <div><span>{caption}</span><strong>{total === undefined ? "—" : formatVND(total)}</strong></div>
    <a href="#purchase-your-ring">View price &amp; order <ArrowDown size={14} aria-hidden /></a>
  </div>;
}

export function PresetConsultation({ contact, onOpenChange }: {
  contact?: PresetContactChannels; onOpenChange: (open: boolean) => void;
}) {
  const phone = contact?.phone;
  return <Dialog onOpenChange={onOpenChange}>
    <DialogTrigger asChild>
      <button type="button" className={styles.consultTrigger} data-memora-advice="" aria-controls="preset-advice-dialog">
        {phone ? <Phone size={15} aria-hidden /> : <MessageCircle size={15} aria-hidden />}
        <span>Get Advice</span>
      </button>
    </DialogTrigger>
    <DialogContent id="preset-advice-dialog" appearance="luminous" className={styles.consultDialog} overlayClassName={styles.consultOverlay}>
      <div className={styles.consultHeading}>
        <DialogTitle>Talk to MEMORA</DialogTitle>
        <DialogDescription>Need help choosing a size, stone or engraving?</DialogDescription>
      </div>
      <div className={styles.consultChannels}>
        {phone && <div>
          <a href={`tel:${phone.replace(/[ ().-]/g, "")}`}><Phone size={17} aria-hidden /> Call {phone}</a>
          <button type="button" aria-label="Copy phone number" onClick={async () => {
            try { await navigator.clipboard.writeText(phone); toast.success("Phone number copied."); }
            catch { toast.error("Couldn’t copy the number. You can select it manually."); }
          }}><Copy size={16} aria-hidden /></button>
        </div>}
        {contact?.email && <div><a href={`mailto:${contact.email}`}><Mail size={17} aria-hidden />{contact.email}</a></div>}
        {contact?.onlineConsultation
          ? <div><Link href="/consultation"><MessageCircle size={17} aria-hidden /> Open MEMORA consultation <ArrowUpRight size={14} aria-hidden /></Link></div>
          : !phone && !contact?.email && <div><Link href="/sizing?scale=memora#how-to-measure">Read the ring sizing guide <ArrowUpRight size={14} aria-hidden /></Link></div>}
      </div>
    </DialogContent>
  </Dialog>;
}
