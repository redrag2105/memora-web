"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Check, Pencil, X } from "lucide-react";
import { originalDesignTitleLimit, untitledOriginalDesign } from "@/lib/catalog/original-design-draft";
import styles from "./studio-architecture.module.css";

export function InlineDesignTitle({ title, onRename }: { title: string; onRename?: (value: string) => void }) {
  const [editing, setEditing] = useState<string>();
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const restore = useRef(false);
  const isEditing = editing !== undefined;
  const name = title.normalize("NFC").trim() || untitledOriginalDesign;

  useLayoutEffect(() => {
    if (isEditing) {
      const field = input.current;
      field?.focus({ preventScroll: true });
      if (field) field.setSelectionRange(field.value.length, field.value.length);
    } else if (restore.current) {
      restore.current = false;
      trigger.current?.focus({ preventScroll: true });
    }
  }, [isEditing]);

  function close() {
    restore.current = true;
    setEditing(undefined);
  }

  function confirm() {
    if (editing === undefined) return;
    const next = editing.normalize("NFC").trim();
    if (next !== title) onRename?.(next);
    close();
  }

  if (!onRename) return <span data-studio-design-name="" title={name}>{name}</span>;

  return <div className={styles.designTitle}>
    {isEditing ? <div role="group" aria-label="Rename design" className={styles.titleEditor} onKeyDown={(event) => {
      // Some browsers report the Enter that ends composition with key code 229.
      if (event.nativeEvent.isComposing || event.keyCode === 229) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      } else if (event.key === "Enter" && event.target === input.current) {
        event.preventDefault();
        confirm();
      }
    }}>
      <span className={styles.titleField}>
        <input ref={input} aria-label="Design name" type="text" value={editing} maxLength={originalDesignTitleLimit}
          placeholder={untitledOriginalDesign} onChange={(event) => setEditing(event.target.value)} />
      </span>
      <span className={styles.titleActions}>
        <button type="button" aria-label="Save name" title="Save name" onClick={confirm}><Check size={16} strokeWidth={1.7} aria-hidden /></button>
        <button type="button" aria-label="Cancel rename" title="Cancel rename" onClick={close}><X size={15} strokeWidth={1.6} aria-hidden /></button>
      </span>
    </div> : <button ref={trigger} type="button" aria-label={`Rename ${name}`} title={name} onClick={() => setEditing(title)}>
      <span>{name}</span><Pencil size={16} aria-hidden />
    </button>}
  </div>;
}
