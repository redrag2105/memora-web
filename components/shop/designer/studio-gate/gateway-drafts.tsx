"use client";

import { Bookmark, FilePenLine } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ActionMedallion } from "@/components/ui/action-medallion";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { accountSignInHref } from "@/lib/account-destination";
import { listOriginalDesigns, untitledOriginalDesign, type OriginalDesignDraft } from "@/lib/catalog/original-design-draft";
import { useStudioOwner } from "../use-studio-owner";
import styles from "./studio-gate.module.css";

type SavedDesign = { id: string; title: string; updatedAt: number };
const mobileQuery = "(max-width: 640px)";
const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

function subscribeViewport(listener: () => void) {
  const query = matchMedia(mobileQuery);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

function titleFor(draft: OriginalDesignDraft) {
  if (draft.title.trim()) return draft.title.trim();
  const note = draft.creative?.draft.trim() || draft.creative?.messages.find(({ text }) => text.trim())?.text || draft.brief.prompt;
  const excerpt = note.trim().replace(/\s+/g, " ");
  const letters = Array.from(excerpt);
  return letters.length > 64 ? `${letters.slice(0, 64).join("").trimEnd()}…` : excerpt || untitledOriginalDesign;
}

export function GatewayDrafts({ disabled }: { disabled: boolean }) {
  const { owner, checking, failed, retry } = useStudioOwner();
  const mobile = useSyncExternalStore(subscribeViewport, () => matchMedia(mobileQuery).matches, () => false);
  const [saved, setSaved] = useState<{ owner: string; designs: SavedDesign[] | null }>();
  const [readAttempt, setReadAttempt] = useState(0);
  useEffect(() => {
    if (!owner?.accountId) return;
    const read = () => {
      try {
        const designs = listOriginalDesigns(localStorage, owner.key).map(({ id, draft, updatedAt }) => ({ id, title: titleFor(draft), updatedAt }));
        setSaved({ owner: owner.key, designs });
      } catch { setSaved({ owner: owner.key, designs: null }); }
    };
    const frame = requestAnimationFrame(read);
    window.addEventListener("storage", read);
    window.addEventListener("pageshow", read);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("storage", read);
      window.removeEventListener("pageshow", read);
    };
  }, [owner, readAttempt]);
  const designs = owner?.accountId && saved?.owner === owner.key ? saved.designs : undefined;
  return <Sheet>
    <SheetTrigger asChild>
      <Button type="button" variant="customer-secondary" size="customer" disabled={disabled} className={styles.draftTrigger}>
        <Bookmark size={16} aria-hidden /> Saved designs {Boolean(designs?.length) && <span className={styles.count}>{designs?.length}</span>}
      </Button>
    </SheetTrigger>
    <SheetContent side={mobile ? "bottom" : "right"} className={styles.draftSheet}>
      <SheetTitle className={styles.draftTitle}>Saved designs</SheetTitle>
      <SheetDescription>Original designs saved to this device.</SheetDescription>
      {checking ? <p role="status">Reading your saved designs…</p>
        : failed ? <div><p role="status">Your account could not be checked.</p>
          <Button type="button" variant="customer-secondary" onClick={retry}>Try again</Button></div>
        : !owner?.accountId ? <StorefrontLink href={accountSignInHref("/design")} className={styles.resume}>
          Sign in to view saved designs
        </StorefrontLink>
        : designs === undefined ? <p role="status">Reading your saved designs…</p>
        : designs === null ? <div className="grid justify-items-start gap-2">
          <p role="status">Saved drafts on this device couldn’t be read.</p>
          <Button type="button" variant="customer-secondary" size="customer" onClick={() => setReadAttempt((attempt) => attempt + 1)}>Try again</Button>
        </div>
        : designs.length === 0 ? <p>You don’t have any saved designs on this device yet.</p>
        : <ul className={styles.drafts}>{designs.map(({ id, title, updatedAt }) => <li key={id}>
      <StorefrontLink className={styles.draft} href={`/design/new/${id}`} prefetch={false}>
        <ActionMedallion icon={FilePenLine} tone="soft" />
        <span className={styles.draftIdentity}><strong>{title}</strong>
          <span>Original Design · Draft · <time dateTime={new Date(updatedAt).toISOString()}>
            {dateFormat.format(updatedAt)}
          </time></span>
        </span>
        <span className={styles.resume}>Resume</span>
      </StorefrontLink>
    </li>)}</ul>}
    </SheetContent>
  </Sheet>;
}
