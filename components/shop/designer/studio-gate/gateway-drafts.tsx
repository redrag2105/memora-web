"use client";

import { ArrowUpRight, FilePenLine } from "lucide-react";
import { useEffect, useState } from "react";
import { ActionMedallion } from "@/components/ui/action-medallion";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { listOriginalDesigns, untitledOriginalDesign, type OriginalDesignDraft } from "@/lib/catalog/original-design-draft";
import { useStudioOwner } from "../use-studio-owner";
import styles from "./studio-gate.module.css";

type SavedDesign = { id: string; title: string; updatedAt: number };

function titleFor(draft: OriginalDesignDraft) {
  if (draft.title.trim()) return draft.title.trim();
  const note = draft.creative?.draft.trim() || draft.creative?.messages.find(({ text }) => text.trim())?.text || draft.brief.prompt;
  const excerpt = note.trim().replace(/\s+/g, " ");
  const letters = Array.from(excerpt);
  return letters.length > 64 ? `${letters.slice(0, 64).join("").trimEnd()}…` : excerpt || untitledOriginalDesign;
}

export function GatewayDrafts() {
  const { owner, checking } = useStudioOwner();
  const [saved, setSaved] = useState<{ owner: string; designs: SavedDesign[] | null }>();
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
  }, [owner]);
  const designs = owner?.accountId && saved?.owner === owner.key ? saved.designs : undefined;
  if (checking || designs === undefined || designs?.length === 0) return null;
  if (!designs) return <p role="status" className={styles.draftError}>Saved drafts on this device couldn’t be read.</p>;

  return <section className={styles.drafts} aria-labelledby="gateway-drafts-title">
    <h2 id="gateway-drafts-title">Saved on this device</h2>
    <ul>{designs.map(({ id, title, updatedAt }) => <li key={id}>
      <StorefrontLink className={styles.draft} href={`/design/new/${id}`} prefetch={false}>
        <ActionMedallion icon={FilePenLine} tone="soft" />
        <span className={styles.draftIdentity}><strong>{title}</strong>
          <span>Original Design · Draft · <time dateTime={new Date(updatedAt).toISOString()}>
            {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(updatedAt)}
          </time></span>
        </span>
        <span className={styles.resume}>Resume <ArrowUpRight size={16} aria-hidden /></span>
      </StorefrontLink>
    </li>)}</ul>
  </section>;
}
