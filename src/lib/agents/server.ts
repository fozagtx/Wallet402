import "server-only";
import { after } from "next/server";
import { EXPLORER, X402_NETWORK } from "@/lib/config";
import { broadcast, db } from "@/lib/db/server";
import { Invalid } from "@/lib/http";
import { centsToUsd } from "@/lib/money";
import { Unauthorized } from "@/lib/pollar/server";
import { hashApiKey, looksLikeApiKey, signWebhook } from "./keys";
import { humanPhase } from "./policy";

// ─── Rows ──────────────────────────────────────────────────────────────────

export type AgentRow = {
  id: string;
  owner_id: string;
  group_id: string | null;
  name: string;
  status: "pending" | "active" | "suspended";
  wallet_address: string | null;
  seal_public_key: string | null;
  api_key_prefix: string | null;
  claim_expires_at: string | null;
  per_order_cents: number;
  daily_cents: number;
  limit_days: number;
  brand: string;
  squads_limit?: string | null;
  squads_limit_cents?: number | null;
  squads_period?: string | null;
  lifetime_cents: number;
  approval_over_cents: number | null;
  webhook_url: string | null;
  last_seen_at: string | null;
  suspended_at: string | null;
  created_at: string;
};

export type OrderRow = {
  id: string;
  owner_id: string;
  agent_id: string;
  amount_cents: number;
  purpose: string;
  phase: string;
  idempotency_key: string | null;
  pay_to: string | null;
  memo: string;
  expires_at: string | null;
  tx_ref: string | null;
  payer: string | null;
  paid_at: string | null;
  decided_by: string | null;
  decided_at: string | null;
  decision_note: string | null;
  card_ref: string | null;
  last4: string | null;
  exp_month: string | null;
  exp_year: string | null;
  sealed_card: unknown;
  claimed_at: string | null;
  ready_at: string | null;
  delivered_at: string | null;
  attempts: number;
  error: string | null;
  created_at: string;
  updated_at: string;
};

/** Agent columns safe to show the operator (no hashes, no webhook secret). */
export const AGENT_COLUMNS =
  "id, owner_id, group_id, name, status, wallet_address, seal_public_key, api_key_prefix, claim_expires_at, per_order_cents, daily_cents, limit_days, lifetime_cents, brand, squads_limit, squads_limit_cents, squads_period, approval_over_cents, webhook_url, last_seen_at, suspended_at, created_at";

/** Order columns for the operator: everything but the sealed card. */
export const ORDER_COLUMNS =
  "id, owner_id, agent_id, amount_cents, purpose, phase, pay_to, memo, expires_at, tx_ref, payer, paid_at, decided_by, decided_at, decision_note, card_ref, last4, exp_month, exp_year, claimed_at, ready_at, delivered_at, attempts, error, created_at, updated_at";

// ─── Agent auth ────────────────────────────────────────────────────────────

export type AgentContext = {
  agent: AgentRow & { webhook_secret: string };
  operator: { payout_wallet: string | null; realtime_key: string; squads_multisig?: string | null; squads_vault?: string | null };
};

/** The agent whose API key this request carries: `Authorization: Bearer ppk_test_…`. */
export async function requireAgent(req: Request): Promise<AgentContext> {
  const auth = req.headers.get("authorization");
  const key = auth?.replace(/^Bearer\s+/i, "").trim() ?? req.headers.get("x-api-key")?.trim();
  if (!looksLikeApiKey(key)) throw new Unauthorized("Send the agent's API key as Authorization: Bearer ppk_test_…");
  const res = await db()
    .from("agents")
    .select(`${AGENT_COLUMNS}, webhook_secret, profiles!inner(payout_wallet, realtime_key, squads_multisig, squads_vault)`)
    .eq("api_key_hash", hashApiKey(key))
    .maybeSingle();
  if (res.error) throw new Error(res.error.message);
  if (!res.data) throw new Unauthorized("That API key isn't valid. It is replaced each time the agent is paired again.");
  const { profiles, ...agent } = res.data as unknown as AgentContext["agent"] & { profiles: AgentContext["operator"] };
  after(async () => {
    await db().from("agents").update({ last_seen_at: new Date().toISOString() }).eq("id", agent.id);
  });
  return { agent, operator: profiles };
}

// ─── Shapes ────────────────────────────────────────────────────────────────

/** An order as its agent sees it. A ready order carries the card, sealed to the agent's key. */
export function orderForAgent(o: OrderRow, origin: string) {
  return {
    id: o.id,
    phase: o.phase,
    status: humanPhase(o.phase),
    amount_usd: centsToUsd(o.amount_cents),
    amount_cents: o.amount_cents,
    purpose: o.purpose,
    created_at: o.created_at,
    expires_at: o.phase === "awaiting_payment" ? o.expires_at : null,
    payment:
      o.phase === "awaiting_payment"
        ? { protocol: "x402", url: `${origin}/api/v1/cards/${o.id}/pay`, amount_usdc: centsToUsd(o.amount_cents), pay_to: o.pay_to, network: X402_NETWORK }
        : null,
    tx_ref: o.tx_ref,
    explorer: o.tx_ref ? EXPLORER(o.tx_ref) : null,
    card:
      o.phase === "ready" || o.phase === "delivered"
        ? { last4: o.last4, exp_month: o.exp_month, exp_year: o.exp_year, sealed: o.phase === "ready" ? o.sealed_card : null }
        : null,
    decision_note: o.decision_note,
    error: o.error,
  };
}

/** Strips anything the operator's browser shouldn't receive. */
export function orderForOperator(o: OrderRow) {
  const { sealed_card: _sealed, idempotency_key: _idem, ...rest } = o;
  void _sealed;
  void _idem;
  return rest;
}

// ─── Events: the operator's live dashboard and the agent's webhook ─────────

export type OrderEvent = "order.created" | "order.approved" | "order.rejected" | "order.cancelled" | "order.paid" | "card.ready" | "order.failed" | "card.delivered";

/** Agents hear about decisions and cards; the dashboard hears about everything. */
const AGENT_HEARS = new Set<OrderEvent>(["order.approved", "order.rejected", "order.cancelled", "card.ready", "order.failed"]);

/**
 * After the response: tells the operator's open dashboard (Supabase Realtime) and, for
 * the events an agent waits on, POSTs a signed webhook to the agent's URL.
 */
export function emitOrderEvents(events: { event: OrderEvent; order: OrderRow }[], agentId: string, origin: string) {
  if (!events.length) return;
  after(async () => {
    const [agentRes, profRes] = await Promise.all([
      db().from("agents").select("id, owner_id, webhook_url, webhook_secret").eq("id", agentId).single(),
      db().from("profiles").select("realtime_key").eq("id", events[0].order.owner_id).single(),
    ]);
    const agent = agentRes.data as { id: string; owner_id: string; webhook_url: string | null; webhook_secret: string } | null;
    const realtimeKey = (profRes.data as { realtime_key: string } | null)?.realtime_key;
    for (const { event, order } of events) {
      if (realtimeKey) await broadcast(realtimeKey, "order", { event, id: order.id, phase: order.phase, agent_id: order.agent_id, amount_cents: order.amount_cents });
      if (agent?.webhook_url && AGENT_HEARS.has(event)) await deliverWebhook(agent as never, event, order, origin);
    }
  });
}

async function deliverWebhook(agent: { id: string; owner_id: string; webhook_url: string; webhook_secret: string }, event: OrderEvent, order: OrderRow, origin: string) {
  const body = JSON.stringify({ event, created_at: new Date().toISOString(), data: orderForAgent(order, origin) });
  let status: number | null = null;
  let error: string | null = null;
  try {
    const res = await fetch(agent.webhook_url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Wallet402-Event": event, "Wallet402-Signature": signWebhook(agent.webhook_secret, body) },
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    });
    status = res.status;
    if (!res.ok) error = `HTTP ${res.status}`;
  } catch (e) {
    error = (e as Error).message;
  }
  await db()
    .from("webhook_deliveries")
    .insert({ owner_id: agent.owner_id, agent_id: agent.id, order_id: order.id, event, url: agent.webhook_url, status, ok: !error, error });
}

/** Webhooks go to public HTTPS endpoints only. */
export function webhookUrl(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  let u: URL;
  try {
    u = new URL(String(v).trim());
  } catch {
    throw new Invalid("The webhook URL isn't a valid link.", "bad_webhook_url");
  }
  const host = u.hostname.toLowerCase();
  const privateHost =
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    /^(127|10|0)\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host === "[::1]" ||
    host.startsWith("[fc") ||
    host.startsWith("[fd");
  if (u.protocol !== "https:" || privateHost) throw new Invalid("The webhook URL must be a public https:// address.", "bad_webhook_url");
  return u.toString();
}

/** The site origin as the caller sees it (for links in responses and webhooks). */
export const originOf = (req: Request) => process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || new URL(req.url).origin;
