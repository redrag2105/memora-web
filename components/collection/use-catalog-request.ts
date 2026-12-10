"use client";

import { useCallback, useEffect, useState } from "react";

const responses = new Map<string, { expires: number; payload: unknown }>();
const pending = new Map<string, Promise<unknown>>();

function peek(key: string | undefined) {
  const cached = key && responses.get(key);
  return cached && cached.expires > Date.now() ? cached.payload : undefined;
}

function cacheResponse(key: string, payload: unknown, ttl: number) {
  responses.delete(key);
  if (responses.size >= 80) {
    const oldest = responses.keys().next();
    if (!oldest.done) responses.delete(oldest.value);
  }
  responses.set(key, { expires: Date.now() + ttl, payload });
}

async function read(url: string, body: string | undefined, key: string, ttl: number) {
  const cached = peek(key);
  if (cached !== undefined) return cached;
  const existing = pending.get(key);
  if (existing) return existing;
  const request = (async () => {
    const response = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body, credentials: "omit", cache: "no-store", signal: AbortSignal.timeout(20_000),
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const error = (payload as { error?: unknown } | null)?.error;
      const failure = new Error(typeof error === "string" ? error : "Could not load this selection.");
      const code = (payload as { code?: unknown } | null)?.code;
      if (code === "plan-unpriced") {
        cacheResponse(key, payload, 45_000);
        return payload;
      }
      throw failure;
    }
    cacheResponse(key, payload, ttl);
    return payload;
  })().finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}

export function cachedCatalogRead(url: string) {
  return peek(JSON.stringify([url, undefined, undefined]));
}

export function loadCatalogRead(url: string, refresh = false) {
  const key = JSON.stringify([url, undefined, undefined]);
  if (refresh) responses.delete(key);
  return read(url, undefined, key, 120_000);
}

export function useCatalogRequest(url: string | undefined, body?: string, delay = 0, ttl = 120_000, freshness?: string) {
  const key = url === undefined ? undefined : JSON.stringify([url, body, freshness]);
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<{ key: string; attempt: number; data?: unknown; error?: string }>();
  const cached = peek(key);
  useEffect(() => {
    if (!url || !key || cached !== undefined) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void read(url, body, key, ttl).then((data) => {
        if (active) setSettled({ key, attempt, data });
      }, (error: unknown) => {
        if (active) setSettled({ key, attempt, error: error instanceof Error ? error.message : "Could not load this selection." });
      });
    }, delay);
    return () => { active = false; window.clearTimeout(timer); };
  }, [url, body, key, delay, ttl, attempt, cached]);
  const result = settled?.key === key && settled?.attempt === attempt ? settled : undefined;
  const refresh = useCallback(() => {
    if (key) responses.delete(key);
    setAttempt((previous) => previous + 1);
  }, [key, setAttempt]);
  return {
    data: cached ?? result?.data, error: cached === undefined ? result?.error : undefined,
    loading: Boolean(key && cached === undefined && !result),
    refresh,
  };
}
