"use client";

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { readPreviousStudioDraft, readStudioDraft, studioWorkspaceKey, writeStudioDraft, type StudioDraftRecord, type StudioDraftWorkspace } from "@/lib/catalog/studio-draft";
import { accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import type { StudioOwner } from "./use-studio-owner";

type Recovery = { state: "reading" | "ready" | "unavailable"; record?: StudioDraftRecord; previous?: boolean };

export function useStudioRecovery({ owner, workspace, dirty, writing, handoff }: {
  owner: StudioOwner | null; workspace: StudioDraftWorkspace; dirty: boolean; writing: boolean; handoff?: string;
}) {
  const ownerKey = owner?.key;
  const { templateId } = workspace;
  const draftId = workspace.editing?.draftId;
  const scope = useMemo(() => ownerKey ? { owner: ownerKey, templateId, draftId, handoff: draftId ? undefined : handoff } : undefined,
    [ownerKey, templateId, draftId, handoff]);
  const [recovery, setRecovery] = useState<Recovery>({ state: "reading" });
  const [preserved, setPreserved] = useState<string>();
  const [storageFailed, setStorageFailed] = useState(false);
  const [hasLocal, setHasLocal] = useState(false);
  const departing = useRef(false);
  const key = studioWorkspaceKey(workspace);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const result = scope ? readStudioDraft(window.localStorage, scope) : { state: "unavailable" as const };
        const previous = result.state === "ready" && !("record" in result) && scope
          ? readPreviousStudioDraft(window.localStorage, scope) : undefined;
        setRecovery(previous ? { state: "ready", record: previous, previous: true } : result);
        setHasLocal(Boolean("record" in result && result.record));
      } catch { setRecovery({ state: "unavailable" }); }
    });
    return () => { cancelled = true; };
  }, [scope]);

  const persist = useCallback((snapshot?: StudioDraftWorkspace, keepSavedRings = false) => {
    let success = false;
    try { success = Boolean(scope && writeStudioDraft(window.localStorage, scope, snapshot, Date.now(), keepSavedRings)); } catch { /* storage unavailable */ }
    setStorageFailed(!success);
    if (success) {
      setPreserved(snapshot ? studioWorkspaceKey(snapshot) : undefined);
      setHasLocal(Boolean(snapshot?.rings.some(({ kind }) => kind === "design")));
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
    const session = (event: MessageEvent<unknown>) => { if (event.data === accountSessionChanged) autosave(); };
    const channel = getAccountSessionChannel();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", hide);
    window.addEventListener(accountSessionChanged, hide);
    channel?.addEventListener("message", session);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener(accountSessionChanged, hide);
      channel?.removeEventListener("message", session);
    };
  }, []);

  function accept() { setRecovery({ state: "ready" }); }
  function discard() {
    if (!persist() && (hasLocal || recovery.record)) return false;
    accept();
    return true;
  }
  return {
    recovery, persist, accept, discard, storageFailed: storageFailed || recovery.state === "unavailable",
    preserved: key === preserved,
    suspendAutosave: () => { departing.current = true; },
    resumeAutosave: () => { departing.current = false; },
  };
}
