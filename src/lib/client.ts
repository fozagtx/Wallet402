"use client";

import { useCallback, useEffect, useState } from "react";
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

export async function publicApi<T = unknown>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(json.error || `Request failed (${res.status})`, json.code, res.status);
  return json as T;
}

export type Me = { profile: { id: string; display_name: string; payout_wallet: string | null; realtime_key: string }; wallets: string[] };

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

let rt: SupabaseClient | null = null;
function realtimeClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  rt ??= createClient(url, anon, { auth: { persistSession: false } });
  return rt;
}

/** Subscribes to the freelancer's private broadcast channel (key from /api/me). */
export function useOwnerChannel(key: string | undefined, onEvent: (event: string, payload: Record<string, unknown>) => void) {
  const [live, setLive] = useState(false);
  useEffect(() => {
    const c = realtimeClient();
    if (!c || !key) return;
    const ch = c
      .channel(`owner:${key}`)
      .on("broadcast", { event: "*" }, (m) => onEvent(m.event, (m.payload ?? {}) as Record<string, unknown>))
      .subscribe((s) => setLive(s === "SUBSCRIBED"));
    return () => {
      setLive(false);
      c.removeChannel(ch);
    };
  }, [key, onEvent]);
  return live;
}
