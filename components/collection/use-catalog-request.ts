"use client";

import { useCallback, useEffect, useState } from "react";
import { estimatePath, reportQuoteTiming } from "@/lib/catalog/quote-timing";

type CatalogResponse = { expires: number; payload: unknown; trace?: string };
type PendingRequest = { controller: AbortController; response: Promise<CatalogResponse>; observers: number; keepAlive: boolean };
const responses = new Map<string, CatalogResponse>();
const pending = new Map<string, PendingRequest>();

function peek(key: string | undefined) {
  const cached = key && responses.get(key);
  return cached && cached.expires > Date.now() ? cached : undefined;
}

function cacheResponse(key: string, payload: unknown, ttl: number, trace?: string): CatalogResponse {
  responses.delete(key);
  if (responses.size >= 80) {
    const oldest = responses.keys().next();
    if (!oldest.done) responses.delete(oldest.value);
  }
  const entry = { expires: Date.now() + ttl, payload, trace };
  responses.set(key, entry);
  return entry;
}

function startRequest(url: string, body: string | undefined, key: string, ttl: number): PendingRequest {
  const controller = new AbortController();
  const response = (async () => {
    const profile = process.env.NODE_ENV === "development" && url === estimatePath;
    const started = profile ? performance.now() : 0;
    const requestTrace = profile ? crypto.randomUUID?.() : undefined;
    if (profile) reportQuoteTiming("request", { trace: requestTrace });
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]);
    const response = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "Content-Type": "application/json", ...(requestTrace && { "X-Memora-Quote-Trace": requestTrace }) },
      body, credentials: "omit", cache: "no-store", signal,
    });
    const payload: unknown = await response.json().catch(() => null);
    signal.throwIfAborted();
    const trace = profile ? response.headers.get("X-Memora-Quote-Trace") ?? undefined : undefined;
    if (profile) reportQuoteTiming("response", { trace, elapsed: performance.now() - started, status: response.status,
      serverTiming: response.headers.get("Server-Timing") ?? undefined });
    if (!response.ok) {
      const error = (payload as { error?: unknown } | null)?.error;
      const failure = new Error(typeof error === "string" ? error : "Could not load this selection.");
      const code = (payload as { code?: unknown } | null)?.code;
      if (code === "plan-unpriced") {
        return cacheResponse(key, payload, 45_000);
      }
      throw failure;
    }
    return cacheResponse(key, payload, ttl, trace);
  })().finally(() => {
    if (pending.get(key)?.controller === controller) pending.delete(key);
  });
  const request = { controller, response, observers: 0, keepAlive: false };
  pending.set(key, request);
  return request;
}

function observeRequest(url: string, body: string | undefined, key: string, ttl: number, abortUnused: boolean, revalidate = false) {
  const cached = revalidate ? undefined : peek(key);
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

const catalogClock = () => Date.now();

export function useCatalogEstimateFreshness(expiresAt?: number) {
  const [expired, setExpired] = useState<number>();
  useEffect(() => {
    if (expiresAt === undefined) return;
    const timer = window.setTimeout(() => setExpired(expiresAt), Math.max(0, expiresAt - catalogClock()));
    return () => window.clearTimeout(timer);
  }, [expiresAt]);
  return expiresAt !== undefined && expired !== expiresAt && expiresAt > catalogClock();
}

export function useCatalogRequest(url: string | undefined, body?: string, delay = 0, ttl = 120_000, freshness?: string,
  abortUnused = false, retainExpired = false) {
  const key = url === undefined ? undefined : JSON.stringify([url, body, freshness]);
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<{ key: string; attempt: number; response?: CatalogResponse; error?: string; cacheHit?: boolean }>();
  const cached = peek(key);
  const result = settled?.key === key && settled?.attempt === attempt ? settled : undefined;
  if (retainExpired && key && cached && result?.response !== cached) setSettled({ key, attempt, response: cached, cacheHit: true });
  const retained = retainExpired && Boolean(result?.response);
  useEffect(() => {
    if (!url || !key || cached || retained) return;
    let active = true;
    let release: (() => void) | undefined;
    const profile = process.env.NODE_ENV === "development" && url === estimatePath;
    const started = profile ? performance.now() : 0;
    const timer = window.setTimeout(() => {
      if (profile) reportQuoteTiming("debounce", { expected: delay, elapsed: performance.now() - started });
      const request = observeRequest(url, body, key, ttl, abortUnused);
      release = request.release;
      void request.response.then((response) => {
        if (active) setSettled({ key, attempt, response });
      }, (error: unknown) => {
        if (active) setSettled({ key, attempt, error: error instanceof Error ? error.message : "Could not load this selection." });
      });
    }, delay);
    return () => { active = false; window.clearTimeout(timer); release?.(); };
  }, [url, body, key, delay, ttl, attempt, cached, abortUnused, retained]);
  useEffect(() => {
    if (url === estimatePath && result?.cacheHit) reportQuoteTiming("cache-hit", { trace: result.response?.trace });
  }, [url, result]);
  const refresh = useCallback(() => {
    if (key) responses.delete(key);
    setAttempt((previous) => previous + 1);
  }, [key, setAttempt]);
  const revalidate = useCallback(async (signal: AbortSignal) => {
    if (!url || !key) throw new Error("Choose a valid ring configuration.");
    signal.throwIfAborted();
    const observation = observeRequest(url, body, key, ttl, abortUnused, true);
    let release = observation.release;
    const stop = () => { release?.(); release = undefined; };
    signal.addEventListener("abort", stop, { once: true });
    try {
      const response = await observation.response;
      signal.throwIfAborted();
      setSettled({ key, attempt, response });
      return response;
    } finally {
      signal.removeEventListener("abort", stop);
      stop();
    }
  }, [url, key, body, ttl, abortUnused, attempt]);
  const response = cached ?? result?.response;
  return {
    data: response?.payload, expiresAt: response?.expires, trace: response?.trace, attempt,
    error: cached === undefined ? result?.error : undefined,
    loading: Boolean(key && cached === undefined && !result),
    refresh, revalidate,
  };
}
