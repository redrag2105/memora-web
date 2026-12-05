"use client";

import { useRef, useState } from "react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  canOpenRingClaim, claimCategories, claimResolutions, completedSaleProof, type AfterSalesClaim, type AfterSalesEvent, type ClaimIssue,
} from "@/lib/prototype/after-sales";
import { loadPrototypeOrderById, orderReference, updatePrototypeAfterSales, type PrototypeOrderRecord } from "@/lib/prototype/orders";
import { vietnamOrderDay } from "@/lib/prototype/plain-order";
import { AfterSalesClaimView } from "./after-sales-claim";
import { ClaimPhotoInput, saveWithClaimImages } from "./claim-evidence";

const button = "inline-flex min-h-11 max-w-full cursor-pointer items-center justify-center rounded-full border border-ring-primary/20 px-4 py-2 text-center text-sm font-medium hover:border-ring-accent disabled:cursor-not-allowed disabled:opacity-50";
const field = "block min-h-11 w-full min-w-0 rounded-xl border border-ring-primary/20 bg-white px-3 py-2";

export function AfterSalesPanel({ record, onChange }: {
  record: PrototypeOrderRecord;
  onChange: (order: PrototypeOrderRecord) => void;
}) {
  const [open, setOpen] = useState(false);
  const [followUp, setFollowUp] = useState<AfterSalesClaim>();
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [today] = useState(() => vietnamOrderDay(new Date().toISOString()));
  const processing = useRef(false);
  const completed = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const followUpOpener = useRef<HTMLButtonElement>(null);
  const proof = completedSaleProof(record);
  if (!proof) return null;
  const proofReference = proof.reference;
  const claims = record.afterSales?.claims ?? [];
  const available = record.items.filter(({ id }) => canOpenRingClaim(record, id));
  const close = (value: boolean) => {
    if (uploading || busy) return;
    setOpen(value);
    setError("");
    if (!value) setFollowUp(undefined);
  };

  async function save(event: AfterSalesEvent) {
    if (processing.current) return false;
    processing.current = true;
    setError("");
    setBusy(true);
    try {
      onChange(await updatePrototypeAfterSales(record.id, event));
      return true;
    } catch (problem) {
      const latest = loadPrototypeOrderById(record.id);
      if (latest) onChange(latest);
      setError(problem instanceof Error ? problem.message : "This step couldn’t be saved.");
      return false;
    } finally {
      processing.current = false;
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="after-sales-heading" className="min-w-0 space-y-4 rounded-3xl border border-ring-primary/10 bg-white/75 p-5 wrap-anywhere sm:p-7">
      <h2 id="after-sales-heading" ref={heading} tabIndex={-1} className="font-serif text-2xl">After-sales support</h2>
      {!claims.length && <p className="text-sm text-shop-muted">Report an issue or request care for a ring you’ve received.</p>}
      <Dialog open={open} onOpenChange={close}>
        {available.length > 0 && <DialogTrigger asChild>
          <button type="button" className={button} onClick={() => setFollowUp(undefined)}>Start a claim</button>
        </DialogTrigger>}
        <DialogContent showCloseButton={false} onCloseAutoFocus={(event) => {
          if (completed.current || followUpOpener.current) {
            event.preventDefault();
            const target = !completed.current && followUpOpener.current?.isConnected ? followUpOpener.current : heading.current;
            target?.focus();
          }
          followUpOpener.current = null;
          completed.current = false;
        }} className="max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-3xl bg-ring-background p-5 text-ring-primary sm:max-w-lg sm:p-7 motion-reduce:animate-none wrap-anywhere">
          <DialogTitle className="font-serif text-2xl">{followUp ? "Follow up on a claim" : "Start a claim"}</DialogTitle>
          <DialogDescription className="text-shop-muted">Tell us what happened to one ring. The atelier will review your request and suggest the next step.</DialogDescription>
          <form className="min-w-0 space-y-4" onSubmit={async (event) => {
            event.preventDefault();
            if (uploading || busy) return;
            const data = new FormData(event.currentTarget);
            const issue: Omit<ClaimIssue, "evidence"> = {
              category: data.get("category") as ClaimIssue["category"], description: String(data.get("description") ?? ""),
              discoveredDate: String(data.get("discoveredDate") ?? "") || undefined,
              requestedResolution: (data.get("requestedResolution") || undefined) as ClaimIssue["requestedResolution"],
            };
            const ringId = followUp?.ringId ?? String(data.get("ringId") ?? "");
            setUploading(true);
            setError("");
            try {
              const saved = await saveWithClaimImages(data, (evidence) => save({
                type: "submit-claim", id: orderReference("CLAIM-"), ringId, proofReference,
                issue: { ...issue, evidence }, previousClaimId: followUp?.id,
              }));
              if (saved) {
                completed.current = true;
                setOpen(false);
                setFollowUp(undefined);
              }
            } catch (problem) {
              setError(problem instanceof Error ? problem.message : "Your photos couldn’t be saved.");
            } finally {
              setUploading(false);
            }
          }}>
            {followUp ? <p className="font-medium">Previous case {followUp.id.slice(-9)}</p>
              : <label className="block space-y-1">Ring
                <select name="ringId" className={field} defaultValue="" required>
                  <option value="" disabled>Select a ring</option>
                  {available.map((ring) => <option key={ring.id} value={ring.id}>Ring {record.items.indexOf(ring) + 1} · {ring.name}</option>)}
                </select>
              </label>}
            <label className="block space-y-1">Issue category
              <select name="category" className={field} defaultValue="" required>
                <option value="" disabled>Choose an issue</option>
                {Object.entries(claimCategories).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
              </select>
            </label>
            <label className="block space-y-1">What happened?
              <textarea name="description" className={field} maxLength={1500} rows={3} required />
            </label>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <label className="block min-w-0 space-y-1">Date noticed (optional)
                <input type="date" name="discoveredDate" className={field} max={today} />
              </label>
              <label className="block min-w-0 space-y-1">Requested outcome (optional)
                <select name="requestedResolution" className={field}>
                  <option value="">Ask the atelier</option>
                  {Object.entries(claimResolutions).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                </select>
              </label>
            </div>
            <ClaimPhotoInput />
            {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <DialogClose asChild><button type="button" className={button} disabled={uploading || busy}>Cancel</button></DialogClose>
              <button type="submit" className={`${button} bg-ring-primary text-white`} disabled={uploading || busy || !available.length}>
                {uploading ? "Saving claim" : "Submit claim"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      {error && !open && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {claims.slice().reverse().map((claim) => <AfterSalesClaimView key={claim.id} record={record} claim={claim} busy={busy} save={save}
        onFollowUp={(opener) => { followUpOpener.current = opener; setError(""); setFollowUp(claim); setOpen(true); }} />)}
    </section>
  );
}
