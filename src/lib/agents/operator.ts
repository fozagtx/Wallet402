import "server-only";
import { CLAIM_TTL_S, MAX_ORDER_CENTS } from "@/lib/config";
import { db } from "@/lib/db/server";
import { Invalid } from "@/lib/http";
import { fmtUsd, parseUsd } from "@/lib/money";
import { newClaimCode } from "./keys";
import { AGENT_COLUMNS, type AgentRow } from "./server";

export type Limits = { per_order_cents: number; daily_cents: number; limit_days: number; lifetime_cents: number; approval_over_cents: number | null };

/**
 * Limits from the dashboard, in dollars: per_order_usd, daily_usd, lifetime_usd and
 * approval_over_usd (empty or null: never ask). Only the fields sent are changed;
 * the result must still read per card ≤ 24 hours ≤ lifetime.
 */
export function parseLimits(body: Record<string, unknown>, current?: Limits): Partial<Limits> {
  const out: Partial<Limits> = {};
  const money = (key: string, label: string) => {
    if (body[key] === undefined) return undefined;
    const c = parseUsd(body[key]);
    if (c === null) throw new Invalid(`${label} must be a dollar amount, e.g. 25.`, "bad_limit");
    if (c > MAX_ORDER_CENTS * 100) throw new Invalid(`${label} can be at most ${fmtUsd(MAX_ORDER_CENTS * 100)}.`, "bad_limit");
    return c;
  };
  const per = money("per_order_usd", "The limit per card");
  const day = money("daily_usd", "The spending limit");
  const life = money("lifetime_usd", "The lifetime limit");
  if (per !== undefined) out.per_order_cents = per;
  if (day !== undefined) out.daily_cents = day;
  if (body.limit_days !== undefined) {
    const d = Number(body.limit_days);
    if (!Number.isInteger(d) || d < 1 || d > 365) throw new Invalid("The number of days must be a whole number from 1 to 365.", "bad_limit");
    out.limit_days = d;
  }
  if (life !== undefined) out.lifetime_cents = life;
  if (body.approval_over_usd !== undefined) {
    const v = body.approval_over_usd;
    if (v === null || v === "") out.approval_over_cents = null;
    else {
      const c = parseUsd(v) ?? (v === 0 || v === "0" ? 0 : null);
      if (c === null) throw new Invalid("The approval threshold must be a dollar amount, or empty to never ask.", "bad_limit");
      out.approval_over_cents = c;
    }
  }
  const merged = { ...current, ...out } as Limits;
  if (merged.per_order_cents !== undefined && merged.daily_cents !== undefined && merged.per_order_cents > merged.daily_cents) {
    throw new Invalid("The most per card can't be more than the spending limit.", "bad_limit");
  }
  if (merged.daily_cents !== undefined && merged.lifetime_cents !== undefined && merged.daily_cents > merged.lifetime_cents) {
    throw new Invalid("The spending limit can't be more than the total ever.", "bad_limit");
  }
  return out;
}

/** Which agent it is, for its logo. Unknown values become "other". */
export function agentBrand(v: unknown): string {
  const ok = ["claudecode", "codex", "grok", "cursor", "githubcopilot", "muse", "other"];
  return typeof v === "string" && ok.includes(v) ? v : "other";
}

export function agentName(v: unknown): string {
  const name = typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
  if (!name || name.length > 60) throw new Invalid("Give the agent a name, up to 60 characters.", "bad_name");
  return name;
}

/** The operator's own agent, or 404. */
export async function operatorAgent(ownerId: string, id: string): Promise<AgentRow> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Invalid("Agent not found.", "not_found", 404);
  const res = await db().from("agents").select(AGENT_COLUMNS).eq("id", id).eq("owner_id", ownerId).maybeSingle();
  if (res.error) throw new Error(res.error.message);
  if (!res.data) throw new Invalid("Agent not found.", "not_found", 404);
  return res.data as unknown as AgentRow;
}

/** Checks a group belongs to the operator; null clears it. */
export async function groupId(ownerId: string, v: unknown): Promise<string | null> {
  if (v === null || v === "" || v === undefined) return null;
  const id = String(v);
  const res = await db().from("agent_groups").select("id").eq("id", id).eq("owner_id", ownerId).maybeSingle();
  if (!res.data) throw new Invalid("That group doesn't exist.", "bad_group");
  return id;
}

/** A fresh one-time claim code for pairing (or re-pairing) an agent. */
export async function issueClaimCode(agentId: string) {
  const { code, hash } = newClaimCode();
  const expires = new Date(Date.now() + CLAIM_TTL_S * 1000).toISOString();
  const up = await db().from("agents").update({ claim_code_hash: hash, claim_expires_at: expires }).eq("id", agentId);
  if (up.error) throw new Error(up.error.message);
  return { code, expires_at: expires };
}

export type Spend = { agent_id: string; day_cents: number; lifetime_cents: number; pending_approvals: number };

export async function fleetSpend(ownerId: string): Promise<Map<string, Spend>> {
  await db().rpc("expire_orders", { p_owner: ownerId, p_agent: null });
  const res = await db().rpc("fleet_spend", { p_owner: ownerId });
  if (res.error) throw new Error(res.error.message);
  return new Map(((res.data ?? []) as Spend[]).map((s) => [s.agent_id, { ...s, day_cents: Number(s.day_cents), lifetime_cents: Number(s.lifetime_cents) }]));
}
