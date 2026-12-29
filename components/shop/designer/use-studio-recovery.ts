"use client";

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { readPreviousStudioDraft, readStudioDraft, savedPresetScope, studioDraftKey, studioWorkspaceKey, writeStudioDraft, type StudioDraftRecord, type StudioDraftWorkspace } from "@/lib/catalog/studio-draft";
import { designFingerprint, studioBackup } from "@/lib/catalog/studio-checkpoint";
import { hasCreativeWork } from "@/lib/catalog/atelier-creative-state";
import { studioSizeNumber } from "@/lib/catalog/studio-size";
import { accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import type { StudioOwner } from "./use-studio-owner";

function contentKey(workspace: StudioDraftWorkspace) {
  return designFingerprint({
    title: workspace.title?.trim(), template: workspace.templateId,
    creative: Object.entries(workspace.creativeByRing ?? {}).filter(([, state]) => hasCreativeWork(state)).sort(([a], [b]) => a.localeCompare(b))
      .map(([id, state]) => [id, { ...state, topic: undefined }]),
    brief: workspace.creativeBrief,
    rings: workspace.rings.map(ring => {
      const config = ring.configuration;
      const size = config && studioSizeNumber(config.size);
      return {
        id: ring.id, template: ring.templateId, memory: ring.keepsakeDesignId,
        config: config && { ...config, review: undefined, size: Number.isFinite(size) ? size : config.size.trim(),
          stones: [...config.stones].sort((a, b) => a.slotNumber - b.slotNumber) },
      };
    }),
  });
}

function locationKey(workspace: StudioDraftWorkspace) {
  return JSON.stringify([workspace.active, workspace.mode, workspace.rings.map(ring => ring.kind === "design" && ring.step)]);
}

function checkpointFor(workspace: StudioDraftWorkspace) {
  return { revision: workspace.editing?.revision, key: contentKey(workspace), location: locationKey(workspace) };
}

type Recovery = { state: "reading" | "ready" | "unavailable"; record?: StudioDraftRecord; previous?: string; unusable?: boolean };

export function useStudioRecovery({ owner, workspace, dirty, writing, handoff, savedDesign, startFresh }: {
  owner: StudioOwner | null; workspace: StudioDraftWorkspace; dirty: boolean; writing: boolean; handoff?: string; savedDesign?: string; startFresh?: boolean;
}) {
  const ownerKey = owner?.key;
  const { templateId } = workspace;
  const draftId = workspace.editing?.draftId;
  const currentRevision = useEffectEvent(() => workspace.editing?.revision);
  const scope = useMemo(() => ownerKey ? savedDesign && !draftId ? savedPresetScope(ownerKey, templateId, savedDesign)
    : { owner: ownerKey, templateId, draftId, handoff: draftId ? undefined : handoff } : undefined,
  [ownerKey, templateId, draftId, handoff, savedDesign]);
  const [recovery, setRecovery] = useState<Recovery>({ state: "reading" });
  const [preserved, setPreserved] = useState<string>();
  const [storageFailed, setStorageFailed] = useState(false);
  const [storageConflict, setStorageConflict] = useState(false);
  const [savedContent, setSavedContent] = useState<ReturnType<typeof checkpointFor>>();
  const checkpoint = savedContent?.revision === workspace.editing?.revision ? savedContent?.key : undefined;
  const [restored, setRestored] = useState(false);
  const departing = useRef(false);
  const observed = useRef<{ key: string; raw: string | null; savedKey?: string }>(null);
  const key = studioWorkspaceKey(workspace);
  const content = contentKey(workspace);
  const changed = checkpoint !== undefined ? checkpoint !== content : dirty;
  const moved = checkpoint !== undefined && savedContent?.location !== locationKey(workspace);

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
        const editRevision = currentRevision();
        const matchesCart = (record?: StudioDraftRecord) => !draftId ||
          record?.workspace.editing?.revision === editRevision ||
          record?.workspace.rings.some(ring => ring.kind === "design" && ring.checkCart);
        const saved = "record" in result && matchesCart(result.record) ? result.record : undefined;
        setSavedContent(saved && checkpointFor(saved.workspace));
        const backup = scope && storageKey && (!savedDesign || startFresh || saved)
          ? readStudioDraft(studioBackup(sessionStorage, storageKey, raw), scope) : undefined;
        const resume = backup && "record" in backup && matchesCart(backup.record) ? backup.record : undefined;
        setRestored(Boolean(resume));
        const previous = !resume && result.state === "ready" && !("record" in result) && scope && !savedDesign
          ? readPreviousStudioDraft(window.localStorage, scope) : undefined;
        setRecovery(resume ? { state: "ready", record: resume } : previous ? { state: "ready", record: previous.record, previous: previous.design }
          : { ...result, record: saved, unusable: raw !== null && result.state === "ready" && !("record" in result) });

        setPreserved(undefined);
      } catch { setRecovery({ state: "unavailable" }); }
    });
    return () => { cancelled = true; };
  }, [scope, savedDesign, startFresh, draftId]);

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
        const backup = studioBackup(sessionStorage, storageKey, observed.current.raw);
        if (explicitlySaved && snapshot) {
          success = writeStudioDraft(localStorage, scope, snapshot, Date.now(), true, true);
          if (success) {
            const result = readStudioDraft(localStorage, scope);
            if (!("record" in result) || !result.record || contentKey(result.record.workspace) !== contentKey(snapshot)) {
              throw new Error("Draft readback failed");
            }
            observed.current = { key: storageKey, raw: localStorage.getItem(storageKey) };
            setSavedContent(checkpointFor(result.record.workspace));
            backup.removeItem(storageKey);
          }
        } else {
          success = writeStudioDraft(backup, scope, snapshot, Date.now(), keepSavedRings);
          if (success) observed.current.savedKey = snapshot && backup.getItem(storageKey) ? savedKey : undefined;
        }
      }
    } catch { /* storage unavailable */ }
    setStorageFailed(!success);
    if (success) {
      setPreserved(observed.current?.savedKey);
      if (explicitlySaved || !snapshot) setRestored(false);
    }
    return success;
  }, [scope]);

  const autosave = useEffectEvent(() => {
    if (departing.current || writing || recovery.state === "reading" || recovery.record) return;
    if (!changed && !moved && !workspace.rings.some(ring => ring.kind === "design" && ring.checkCart)) {
      if (preserved || restored) persist();
    } else if (key !== preserved) persist(workspace);
  });

  useEffect(() => {
    const timer = window.setTimeout(autosave, 800);
    return () => clearTimeout(timer);
  }, [key, changed, moved, writing, recovery, restored, preserved]);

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
  function readCheckpoint() {
    if (!scope || !checkpoint || storageConflict) return;
    const storageKey = studioDraftKey(scope);
    if (observed.current?.key !== storageKey || localStorage.getItem(storageKey) !== observed.current.raw) return;
    const result = readStudioDraft(localStorage, scope);
    const snapshot = "record" in result && result.record?.workspace;
    if (!snapshot || snapshot.editing?.revision !== workspace.editing?.revision ||
        snapshot.rings.some(ring => ring.kind === "cart" || ring.checkCart) || contentKey(snapshot) !== checkpoint) return;
    return snapshot;
  }
  function discard() {
    // A newer checkpoint in a different tab must never block discarding this tab's edits.
    try {
      if (scope) {
        const storageKey = studioDraftKey(scope);
        studioBackup(sessionStorage, storageKey, null).removeItem(storageKey);
        if (observed.current?.key === storageKey) observed.current.savedKey = undefined;
      }
    } catch { return false; }
    setSavedContent(undefined);
    setPreserved(undefined);
    setRestored(false);
    accept();
    return true;
  }
  return {
    recovery, persist, accept, discard, readCheckpoint, storageConflict, storageFailed: storageFailed || recovery.state === "unavailable",
    changed, restored, hasCheckpoint: checkpoint !== undefined, preserved: changed && key === preserved,
    suspendAutosave: () => { departing.current = true; },
    resumeAutosave: () => { departing.current = false; },
  };
}
