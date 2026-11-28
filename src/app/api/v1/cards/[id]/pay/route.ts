import { payOrder } from "@/lib/agents/orders";
import { requireAgent } from "@/lib/agents/server";
import { fail } from "@/lib/http";

export const maxDuration = 60;

/**
 * x402 for one order. Without PAYMENT-SIGNATURE: 402 Payment Required with the exact
 * USDC requirement. With it: settled through the facilitator from the agent's own
 * wallet, then 200 with the paid order. GET and POST behave the same.
 */
async function handle(req: Request, ctx: RouteContext<"/api/v1/cards/[id]/pay">) {
  try {
    const agent = await requireAgent(req);
    const { id } = await ctx.params;
    return await payOrder(req, agent, id);
  } catch (e) {
    return fail(e);
  }
}

export const GET = handle;
export const POST = handle;
