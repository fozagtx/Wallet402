import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Service-role client. Every table has RLS on with no policies, so this server is
// the only reader and writer; each query below is scoped to the verified Pollar user.
let client: SupabaseClient | null = null;
export function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new NotConfigured("Supabase isn't set up. Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  client ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

export class NotConfigured extends Error {}
export class NotFound extends Error {}

/** Throws a readable error for a failed query, and returns the data otherwise. */
export function must<T>(res: { data: T | null; error: { message: string } | null }, what = "Record"): T {
  if (res.error) throw new Error(res.error.message);
  if (res.data === null) throw new NotFound(`${what} not found.`);
  return res.data;
}

export type Profile = {
  id: string;
  display_name: string;
  payout_wallet: string | null;
  realtime_key: string;
  /** The operator's Squads wallet and its vault, when on-chain limits are set up. */
  squads_multisig?: string | null;
  squads_vault?: string | null;
};

/** The operator's profile, created on first sign-in with their Pollar Solana wallet as the address agents pay. */
export async function ensureProfile(userId: string, wallets: string[]): Promise<Profile> {
  const found = await db().from("profiles").select("*").eq("id", userId).maybeSingle();
  if (found.error) throw new Error(found.error.message);
  if (found.data) {
    if (!found.data.payout_wallet && wallets[0]) {
      const up = await db().from("profiles").update({ payout_wallet: wallets[0] }).eq("id", userId).select("*").single();
      return must(up);
    }
    return found.data as Profile;
  }
  // First sign-in fires several requests at once; if another one created the row
  // first, ignore the conflict and read the row it made.
  const ins = await db()
    .from("profiles")
    .upsert({ id: userId, payout_wallet: wallets[0] ?? null }, { onConflict: "id", ignoreDuplicates: true });
  if (ins.error) throw new Error(ins.error.message);
  const row = await db().from("profiles").select("*").eq("id", userId).single();
  return must(row);
}

/** Sends a Supabase Realtime broadcast to the operator's private channel. */
export async function broadcast(realtimeKey: string, event: string, payload: Record<string, unknown>) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return;
  const res = await fetch(`${url}/realtime/v1/api/broadcast`, {
    method: "POST",
    // New-style sb_secret_ keys go in apikey only; a legacy service_role JWT also works as Bearer.
    headers: { apikey: key, ...(key.startsWith("sb_") ? {} : { Authorization: `Bearer ${key}` }), "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ topic: `owner:${realtimeKey}`, event, payload }] }),
  }).catch((e) => {
    console.error("[realtime]", e);
    return null;
  });
  if (res && !res.ok) console.error("[realtime]", res.status, await res.text());
}

/** 32 random bytes, base64url. */
export function randomToken() {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return Buffer.from(b).toString("base64url");
}
