"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { useAccount } from "@/lib/pollar/useAccount";

export class ApiError extends Error {
  constructor(message: string, readonly code?: string, readonly status?: number) {
    super(message);
  }
}

/** JSON call with the Pollar token; throws ApiError with the server's message. */
export function useApi() {
  const { authedFetch, isAuthenticated } = useAccount();
  const call = useCallback(
    async <T = unknown>(url: string, body?: unknown, method?: string): Promise<T> => {
      const res = await authedFetch(url, {
        method: method ?? (body === undefined ? "GET" : "POST"),
        headers: body === undefined ? undefined : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new ApiError(json.error || `Request failed (${res.status})`, json.code, res.status);
      return json as T;
    },
    [authedFetch],
  );
  return { call, authedFetch, isAuthenticated };
}

export type Me = {
  profile: { id: string; display_name: string; payout_wallet: string | null; realtime_key: string; squads_multisig?: string | null; squads_vault?: string | null };
  wallets: string[];
};

export function useMe() {
  const { call, isAuthenticated } = useApi();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => {
    call<Me>("/api/me").then(setMe, (e) => setError(e.message));
  }, [call]);
  useEffect(() => {
    if (isAuthenticated) reload();
  }, [isAuthenticated, reload]);
  return { me, setMe, error, reload };
}

/** Loads a GET endpoint and reloads it on demand; keeps the last data while reloading. */
export function useLoad<T>(url: string | null) {
  const { call, isAuthenticated } = useApi();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => {
    if (!url) return;
    call<T>(url).then(
      (d) => {
        setData(d);
        setError(null);
      },
      (e) => setError(e.message),
    );
  }, [call, url]);
  useEffect(() => {
    if (isAuthenticated) reload();
  }, [isAuthenticated, reload]);
  return { data, setData, error, reload };
}

// ─── Live events ───────────────────────────────────────────────────────────
// One Supabase Realtime subscription to the operator's private channel, opened by
// <OwnerChannel> in the shell; any component listens with useOwnerEvents.

let rt: SupabaseClient | null = null;
function realtimeClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  rt ??= createClient(url, anon, { auth: { persistSession: false } });
  return rt;
}

export type OwnerEvent = { event: string; payload: Record<string, unknown> };
const listeners = new Set<(e: OwnerEvent) => void>();
let live = false;
const liveListeners = new Set<() => void>();
const setLive = (v: boolean) => {
  live = v;
  liveListeners.forEach((l) => l());
};

/** Opens the channel for this operator. Mount once. */
export function useOwnerChannel(key: string | undefined) {
  useEffect(() => {
    const c = realtimeClient();
    if (!c || !key) return;
    const ch = c
      .channel(`owner:${key}`)
      .on("broadcast", { event: "*" }, (m) => {
        const e = { event: m.event, payload: (m.payload ?? {}) as Record<string, unknown> };
        listeners.forEach((l) => l(e));
      })
      .subscribe((s) => setLive(s === "SUBSCRIBED"));
    return () => {
      setLive(false);
      c.removeChannel(ch);
    };
  }, [key]);
}

/** Calls `onEvent` for every live event; the latest callback is always used. */
export function useOwnerEvents(onEvent: (e: OwnerEvent) => void) {
  const ref = useRef(onEvent);
  useEffect(() => {
    ref.current = onEvent;
  });
  useEffect(() => {
    const l = (e: OwnerEvent) => ref.current(e);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
}

/** Whether the live channel is connected (otherwise pages fall back to polling). */
export function useLive() {
  return useSyncExternalStore(
    (cb) => {
      liveListeners.add(cb);
      return () => liveListeners.delete(cb);
    },
    () => live,
    () => false,
  );
}

/** Runs `fn` every `ms` while the tab is visible. */
export function useInterval(fn: () => void, ms: number) {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") ref.current();
    }, ms);
    return () => clearInterval(id);
  }, [ms]);
}
