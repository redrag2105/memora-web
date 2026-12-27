"use client";

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { readPreviousStudioDraft, readStudioDraft, savedPresetScope, studioDraftKey, studioWorkspaceKey, writeStudioDraft, type StudioDraftRecord, type StudioDraftWorkspace } from "@/lib/catalog/studio-draft";
import { accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import type { StudioOwner } from "./use-studio-owner";

type Recovery = { state: "reading" | "ready" | "unavailable"; record?: StudioDraftRecord; previous?: string; unusable?: boolean };

export function useStudioRecovery({ owner, workspace, dirty, writing, handoff, savedDesign }: {
  owner: StudioOwner | null; workspace: StudioDraftWorkspace; dirty: boolean; writing: boolean; handoff?: string; savedDesign?: string;
}) {
  const ownerKey = owner?.key;
  const { templateId } = workspace;
  const draftId = workspace.editing?.draftId;
  const scope = useMemo(() => ownerKey ? savedDesign && !draftId ? savedPresetScope(ownerKey, templateId, savedDesign)
    : { owner: ownerKey, templateId, draftId, handoff: draftId ? undefined : handoff } : undefined,
  [ownerKey, templateId, draftId, handoff, savedDesign]);
  const [recovery, setRecovery] = useState<Recovery>({ state: "reading" });
  const [preserved, setPreserved] = useState<string>();
  const [storageFailed, setStorageFailed] = useState(false);
  const [storageConflict, setStorageConflict] = useState(false);
  const [hasLocal, setHasLocal] = useState(false);
  const departing = useRef(false);
  const observed = useRef<{ key: string; raw: string | null; savedKey?: string }>(null);
  const key = studioWorkspaceKey(workspace);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const storageKey = scope && studioDraftKey(scope);
        const raw = storageKey ? window.localStorage.getItem(storageKey) : null;
        observed.current = storageKey ? { key: storageKey, raw } : null;
        setStorageConflict(false);
        const result = scope ? readStudioDraft(window.localStorage, scope) : { state: "unavailable" as const };
        const previous = result.state === "ready" && !("record" in result) && scope && !savedDesign
          ? readPreviousStudioDraft(window.localStorage, scope) : undefined;
        setRecovery(previous ? { state: "ready", record: previous.record, previous: previous.design }
          : { ...result, unusable: raw !== null && result.state === "ready" && !("record" in result) });
        setHasLocal(Boolean("record" in result && result.record));
        setPreserved(undefined);
      } catch { setRecovery({ state: "unavailable" }); }
    });
    return () => { cancelled = true; };
  }, [scope, savedDesign]);

  const persist = useCallback((snapshot?: StudioDraftWorkspace, keepSavedRings = false, explicitlySaved = false) => {
    let success = false;
    try {
      if (scope) {
        const storageKey = studioDraftKey(scope);
        if (observed.current?.key !== storageKey || localStorage.getItem(storageKey) !== observed.current.raw) {
          setStorageConflict(true);
          return false;
        }
        const savedKey = snapshot && studioWorkspaceKey(snapshot);
        if (!explicitlySaved && savedKey && savedKey === observed.current.savedKey) return true;
        success = writeStudioDraft(localStorage, scope, snapshot, Date.now(), keepSavedRings, explicitlySaved);
        if (success) {
          const raw = localStorage.getItem(storageKey);
          observed.current = { key: storageKey, raw, savedKey: raw === null ? undefined : savedKey };
          success = !snapshot || observed.current.raw !== null || !keepSavedRings &&
            snapshot.rings.every(({ kind, keepsakeDesignId }) => kind === "cart" && !keepsakeDesignId);
        }
      }
    } catch { /* storage unavailable */ }
    setStorageFailed(!success);
    if (success) {
      setPreserved(observed.current?.savedKey);
      setHasLocal(Boolean(observed.current?.raw));
    }
    return success;
  }, [scope]);

  const autosave = useEffectEvent(() => {
    if (departing.current || writing || recovery.state === "reading" || recovery.record) return;
    if (workspace.editing && !dirty) {
      if (hasLocal) persist();
    } else if ((dirty || hasLocal) && key !== preserved) persist(workspace);
  });

  useEffect(() => {
    const timer = window.setTimeout(autosave, 420);
    return () => clearTimeout(timer);
  }, [key, dirty, writing, recovery, hasLocal]);

  useEffect(() => {
    const visibility = () => { if (document.visibilityState === "hidden") autosave(); };
    const hide = () => autosave();
    const href = location.href;
    const checkpoint = () => { if (location.href !== href) autosave(); };
    const session = (event: MessageEvent<unknown>) => { if (event.data === accountSessionChanged) autosave(); };
    const storage = (event: StorageEvent) => {
      const current = observed.current;
      if (event.storageArea === localStorage && current && (event.key === current.key || event.key === null)) {
        setStorageConflict(event.newValue !== current.raw);
      }
    };
    const channel = getAccountSessionChannel();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", hide);
    window.addEventListener("popstate", checkpoint);
    window.addEventListener("storage", storage);
    window.addEventListener(accountSessionChanged, hide);
    channel?.addEventListener("message", session);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("popstate", checkpoint);
      window.removeEventListener("storage", storage);
      window.removeEventListener(accountSessionChanged, hide);
      channel?.removeEventListener("message", session);
    };
  }, [scope]);

  function accept() { setRecovery({ state: "ready" }); }
  function discard() {
    if (!persist()) return false;
    accept();
    return true;
  }
  return {
    recovery, persist, accept, discard, storageConflict, storageFailed: storageFailed || recovery.state === "unavailable",
    preserved: key === preserved,
    suspendAutosave: () => { departing.current = true; },
    resumeAutosave: () => { departing.current = false; },
  };
}
