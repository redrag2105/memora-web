"use client";

import { useCallback, useEffect, useState } from "react";

type CatalogResponse = { expires: number; payload: unknown };
type PendingRequest = { controller: AbortController; response: Promise<CatalogResponse>; observers: number; keepAlive: boolean };
const responses = new Map<string, CatalogResponse>();
const pending = new Map<string, PendingRequest>();

function peek(key: string | undefined) {
  const cached = key && responses.get(key);
  return cached && cached.expires > Date.now() ? cached : undefined;
}

function cacheResponse(key: string, payload: unknown, ttl: number): CatalogResponse {
  responses.delete(key);
  if (responses.size >= 80) {
    const oldest = responses.keys().next();
    if (!oldest.done) responses.delete(oldest.value);
  }
  const entry = { expires: Date.now() + ttl, payload };
  responses.set(key, entry);
  return entry;
}

function startRequest(url: string, body: string | undefined, key: string, ttl: number): PendingRequest {
  const controller = new AbortController();
  const response = (async () => {
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]);
    const response = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body, credentials: "omit", cache: "no-store", signal,
    });
    const payload: unknown = await response.json().catch(() => null);
    signal.throwIfAborted();
    if (!response.ok) {
      const error = (payload as { error?: unknown } | null)?.error;
      const failure = new Error(typeof error === "string" ? error : "Could not load this selection.");
      const code = (payload as { code?: unknown } | null)?.code;
      if (code === "plan-unpriced") {
        return cacheResponse(key, payload, 45_000);
      }
      throw failure;
    }
    return cacheResponse(key, payload, ttl);
  })().finally(() => {
    if (pending.get(key)?.controller === controller) pending.delete(key);
  });
  const request = { controller, response, observers: 0, keepAlive: false };
  pending.set(key, request);
  return request;
}

function observeRequest(url: string, body: string | undefined, key: string, ttl: number, abortUnused: boolean) {
  const cached = peek(key);
  if (cached) return { response: Promise.resolve(cached) };
  const request = pending.get(key) ?? startRequest(url, body, key, ttl);
  request.observers++;
  request.keepAlive ||= !abortUnused;
  return { response: request.response, release: () => {
    request.observers--;
    if (!request.observers && !request.keepAlive && pending.get(key) === request) {
      pending.delete(key);
      request.controller.abort();
    }
  } };
}

export function cachedCatalogRead(url: string) {
  return peek(JSON.stringify([url, undefined, undefined]))?.payload;
}

export async function loadCatalogRead(url: string, refresh = false) {
  const key = JSON.stringify([url, undefined, undefined]);
  if (refresh) responses.delete(key);
  const request = observeRequest(url, undefined, key, 120_000, false);
  try { return (await request.response).payload; } finally { request.release?.(); }
}

export function useCatalogRequest(url: string | undefined, body?: string, delay = 0, ttl = 120_000, freshness?: string, abortUnused = false) {
  const key = url === undefined ? undefined : JSON.stringify([url, body, freshness]);
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<{ key: string; attempt: number; response?: CatalogResponse; error?: string }>();
  const cached = peek(key);
  useEffect(() => {
    if (!url || !key || cached !== undefined) return;
    let active = true;
    let release: (() => void) | undefined;
    const timer = window.setTimeout(() => {
      const request = observeRequest(url, body, key, ttl, abortUnused);
      release = request.release;
      void request.response.then((response) => {
        if (active) setSettled({ key, attempt, response });
      }, (error: unknown) => {
        if (active) setSettled({ key, attempt, error: error instanceof Error ? error.message : "Could not load this selection." });
      });
    }, delay);
    return () => { active = false; window.clearTimeout(timer); release?.(); };
  }, [url, body, key, delay, ttl, attempt, cached, abortUnused]);
  const result = settled?.key === key && settled?.attempt === attempt ? settled : undefined;
  const refresh = useCallback(() => {
    if (key) responses.delete(key);
    setAttempt((previous) => previous + 1);
  }, [key, setAttempt]);
  const response = cached ?? result?.response;
  return {
    data: response?.payload, expiresAt: response?.expires, error: cached === undefined ? result?.error : undefined,
    loading: Boolean(key && cached === undefined && !result),
    refresh,
  };
}
