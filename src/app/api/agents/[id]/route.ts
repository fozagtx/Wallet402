import { PublicKey } from "@solana/web3.js";
import { audit } from "@/lib/audit";
import { agentBrand, agentName, fleetSpend, groupId, operatorAgent, parseLimits } from "@/lib/agents/operator";
import { AGENT_COLUMNS, orderForOperator, webhookUrl, type OrderRow } from "@/lib/agents/server";
import { broadcast, db } from "@/lib/db/server";
import { fail, Invalid } from "@/lib/http";
import { owner } from "@/lib/session";
import { walletBalances } from "@/lib/solana/server";

/** One agent: spend, wallet balance, recent orders and webhook deliveries. */
export async function GET(req: Request, ctx: RouteContext<"/api/agents/[id]">) {
  try {
    const { userId } = await owner(req);
    const { id } = await ctx.params;
    const agent = await operatorAgent(userId, id);
    const [spend, orders, hooks, secret, balance] = await Promise.all([
      fleetSpend(userId),
      db().from("card_orders").select("*").eq("agent_id", id).order("created_at", { ascending: false }).limit(50),
      db().from("webhook_deliveries").select("id, event, status, ok, error, created_at").eq("agent_id", id).order("created_at", { ascending: false }).limit(10),
      db().from("agents").select("webhook_secret").eq("id", id).single(),
      agent.wallet_address ? walletBalances(agent.wallet_address) : Promise.resolve(null),
    ]);
    return Response.json({
      agent: { ...agent, spend: spend.get(id) ?? { day_cents: 0, lifetime_cents: 0, pending_approvals: 0 } },
      orders: ((orders.data ?? []) as OrderRow[]).map(orderForOperator),
      webhooks: hooks.data ?? [],
      webhook_secret: (secret.data as { webhook_secret: string } | null)?.webhook_secret ?? null,
      balance,
    });
  } catch (e) {
    return fail(e);
  }
}

/** Rename, regroup, change limits or the webhook. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/agents/[id]">) {
  try {
    const { userId, profile } = await owner(req);
    const { id } = await ctx.params;
    const before = await operatorAgent(userId, id);
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const patch: Record<string, unknown> = { ...parseLimits(body, before) };
    if (body.name !== undefined) patch.name = agentName(body.name);
    if (body.brand !== undefined) patch.brand = agentBrand(body.brand);
    // The agent's on-chain (Squads) spending limit, after the operator set or removed it on Solana.
    if (body.squads_limit !== undefined) {
      if (body.squads_limit === null) Object.assign(patch, { squads_limit: null, squads_limit_cents: null, squads_period: null });
      else {
        let addr: string;
        try {
          addr = new PublicKey(String(body.squads_limit)).toBase58();
        } catch {
          throw new Invalid("That isn't a valid Solana address.", "bad_limit");
        }
        const cents = Number(body.squads_limit_cents);
        const period = String(body.squads_period);
        if (!Number.isInteger(cents) || cents <= 0) throw new Invalid("The on-chain limit must be a dollar amount.", "bad_limit");
        if (!["day", "week", "month"].includes(period)) throw new Invalid("The period must be day, week or month.", "bad_limit");
        Object.assign(patch, { squads_limit: addr, squads_limit_cents: cents, squads_period: period });
      }
    }
    if (body.group_id !== undefined) patch.group_id = await groupId(userId, body.group_id);
    if (body.webhook_url !== undefined) patch.webhook_url = webhookUrl(body.webhook_url);
    if (!Object.keys(patch).length) throw new Invalid("Nothing to change.", "empty_patch");
    const res = await db().from("agents").update(patch).eq("id", id).eq("owner_id", userId).select(AGENT_COLUMNS).single();
    if (res.error) throw new Error(res.error.message);
    const changed = Object.fromEntries(Object.keys(patch).map((k) => [k, { from: (before as Record<string, unknown>)[k] ?? null, to: patch[k] }]));
    await audit(req, userId, { type: "operator", id: userId }, "agent.updated", { type: "agent", id }, changed);
    await broadcast(profile.realtime_key, "agent", { id, status: before.status });
    return Response.json({ agent: res.data });
  } catch (e) {
    return fail(e);
  }
}

/** Removes an agent and its orders. Its API key stops working at once. */
export async function DELETE(req: Request, ctx: RouteContext<"/api/agents/[id]">) {
  try {
    const { userId, profile } = await owner(req);
    const { id } = await ctx.params;
    const agent = await operatorAgent(userId, id);
    const open = await db().from("card_orders").select("id").eq("agent_id", id).in("phase", ["paid", "issuing", "ready"]).limit(1);
    if (open.data?.length) throw new Invalid("This agent has a paid card that hasn't been delivered. Suspend it instead, or wait.", "open_orders", 409);
    const res = await db().from("agents").delete().eq("id", id).eq("owner_id", userId);
    if (res.error) throw new Error(res.error.message);
    await audit(req, userId, { type: "operator", id: userId }, "agent.deleted", { type: "agent", id }, { name: agent.name, wallet_address: agent.wallet_address });
    await broadcast(profile.realtime_key, "agent", { id, status: "deleted" });
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
