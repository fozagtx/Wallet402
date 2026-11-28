import { audit } from "@/lib/audit";
import { emitOrderEvents, orderForOperator, originOf, type OrderRow } from "@/lib/agents/server";
import { db } from "@/lib/db/server";
import { fail, Invalid } from "@/lib/http";
import { owner } from "@/lib/session";

/** Puts a paid order whose card failed back in the desk's queue. */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/retry">) {
  try {
    const { userId } = await owner(req);
    const { id } = await ctx.params;
    const res = await db()
      .from("card_orders")
      .update({ phase: "paid", attempts: 0, error: null, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("owner_id", userId)
      .eq("phase", "failed")
      .not("tx_ref", "is", null)
      .is("card_ref", null)
      .select("*")
      .maybeSingle();
    if (res.error) throw new Error(res.error.message);
    if (!res.data) throw new Invalid("Only a paid order whose card failed can be retried.", "not_retryable", 409);
    const order = res.data as OrderRow;
    await audit(req, userId, { type: "operator", id: userId }, "card.retry", { type: "order", id }, { agent_id: order.agent_id });
    emitOrderEvents([{ event: "order.paid", order }], order.agent_id, originOf(req));
    return Response.json({ order: orderForOperator(order) });
  } catch (e) {
    return fail(e);
  }
}
