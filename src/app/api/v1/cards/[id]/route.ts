import { agentOrder } from "@/lib/agents/orders";
import { orderForAgent, originOf, requireAgent } from "@/lib/agents/server";
import { fail } from "@/lib/http";

/** One order. Once it's ready, `card.sealed` holds the card, sealed to this agent's key. */
export async function GET(req: Request, ctx: RouteContext<"/api/v1/cards/[id]">) {
  try {
    const agent = await requireAgent(req);
    const { id } = await ctx.params;
    return Response.json({ order: orderForAgent(await agentOrder(agent, id), originOf(req)) });
  } catch (e) {
    return fail(e);
  }
}
