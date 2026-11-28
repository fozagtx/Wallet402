import { createOrder } from "@/lib/agents/orders";
import { orderForAgent, originOf, requireAgent, type OrderRow } from "@/lib/agents/server";
import { db } from "@/lib/db/server";
import { fail } from "@/lib/http";

/**
 * Order a Visa card.
 *
 *   POST /api/v1/cards { amount_usd: "5.00", purpose: "Domain renewal" }   (Idempotency-Key optional)
 *   → 201 awaiting_payment: pay order.payment.url over x402
 *   → 202 awaiting_approval: a human decides; you get a webhook, or poll GET /api/v1/cards/:id
 *   → 403 the agent is suspended or the amount is over one of its limits
 */
export async function POST(req: Request) {
  try {
    const ctx = await requireAgent(req);
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const { order, replayed } = await createOrder(req, ctx, body);
    return Response.json(
      { order: orderForAgent(order, originOf(req)), replayed },
      { status: replayed ? 200 : order.phase === "awaiting_approval" ? 202 : 201 },
    );
  } catch (e) {
    return fail(e);
  }
}

/** The agent's recent orders, newest first. */
export async function GET(req: Request) {
  try {
    const ctx = await requireAgent(req);
    await db().rpc("expire_orders", { p_owner: null, p_agent: ctx.agent.id });
    const res = await db().from("card_orders").select("*").eq("agent_id", ctx.agent.id).order("created_at", { ascending: false }).limit(50);
    if (res.error) throw new Error(res.error.message);
    const origin = originOf(req);
    return Response.json({ orders: (res.data as OrderRow[]).map((o) => orderForAgent(o, origin)) });
  } catch (e) {
    return fail(e);
  }
}
