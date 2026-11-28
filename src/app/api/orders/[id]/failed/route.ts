import { audit } from "@/lib/audit";
import { emitOrderEvents, orderForOperator, originOf, type OrderRow } from "@/lib/agents/server";
import { db } from "@/lib/db/server";
import { fail, Invalid } from "@/lib/http";
import { owner } from "@/lib/session";

/** Issuing failed in the desk: back to paid for another try, or failed after three. */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/failed">) {
  try {
    const { userId } = await owner(req);
    const { id } = await ctx.params;
    const body = (await req.json().catch(() => ({}))) as { error?: unknown };
    const error = (typeof body.error === "string" ? body.error : "The card couldn't be issued.").slice(0, 500);
    const r = await db().rpc("release_issuing", { p_order: id, p_owner: userId, p_error: error });
    if (r.error) throw new Error(r.error.message);
    const out = r.data as { error?: string; order?: OrderRow };
    if (out.error) throw new Invalid("This order isn't being issued.", "not_issuing", 409);
    const order = out.order!;
    await audit(req, userId, { type: "operator", id: userId }, "card.issue_failed", { type: "order", id }, { error, attempts: order.attempts, phase: order.phase });
    emitOrderEvents([{ event: order.phase === "failed" ? "order.failed" : "order.paid", order }], order.agent_id, originOf(req));
    return Response.json({ order: orderForOperator(order) });
  } catch (e) {
    return fail(e);
  }
}
