import { audit } from "@/lib/audit";
import { agentOrder } from "@/lib/agents/orders";
import { emitOrderEvents, orderForAgent, originOf, requireAgent, type OrderRow } from "@/lib/agents/server";
import { db } from "@/lib/db/server";
import { fail, Invalid } from "@/lib/http";

/**
 * The agent opened its card: the sealed copy is wiped from Wallet402 and the order is
 * delivered. Until then the agent can fetch it again (it's useless to anyone else).
 */
export async function POST(req: Request, ctx: RouteContext<"/api/v1/cards/[id]/ack">) {
  try {
    const agent = await requireAgent(req);
    const { id } = await ctx.params;
    const order = await agentOrder(agent, id);
    if (order.phase === "delivered") return Response.json({ order: orderForAgent(order, originOf(req)) });
    if (order.phase !== "ready") throw new Invalid("The card isn't ready yet.", "not_ready", 409);
    const res = await db()
      .from("card_orders")
      .update({ phase: "delivered", sealed_card: null, delivered_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", order.id)
      .eq("agent_id", agent.agent.id)
      .eq("phase", "ready")
      .select("*")
      .maybeSingle();
    if (res.error) throw new Error(res.error.message);
    const done = (res.data ?? (await agentOrder(agent, id))) as OrderRow;
    if (res.data) {
      await audit(req, agent.agent.owner_id, { type: "agent", id: agent.agent.id }, "card.delivered", { type: "order", id: order.id }, { last4: order.last4 });
      emitOrderEvents([{ event: "card.delivered", order: done }], agent.agent.id, originOf(req));
    }
    return Response.json({ order: orderForAgent(done, originOf(req)) });
  } catch (e) {
    return fail(e);
  }
}
