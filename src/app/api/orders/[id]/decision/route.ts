import { audit } from "@/lib/audit";
import { refusal, type Breach } from "@/lib/agents/policy";
import { emitOrderEvents, orderForOperator, originOf, type OrderRow } from "@/lib/agents/server";
import { PAY_WINDOW_S } from "@/lib/config";
import { db } from "@/lib/db/server";
import { fail, Invalid } from "@/lib/http";
import { owner } from "@/lib/session";

/**
 * Approve or reject an order from the approval queue: { approve: true|false, note? }.
 * Approval re-checks the agent's limits and opens the payment window; the agent is
 * told over its webhook the moment the decision lands.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/decision">) {
  try {
    const { userId, profile } = await owner(req);
    const { id } = await ctx.params;
    const body = (await req.json().catch(() => ({}))) as { approve?: unknown; note?: unknown };
    if (typeof body.approve !== "boolean") throw new Invalid("Send approve: true or false.", "bad_decision");
    if (body.approve && !profile.payout_wallet) throw new Invalid("Set the wallet agents pay for cards first (Cards page).", "no_pay_to", 409);
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 300) || null : null;
    const r = await db().rpc("decide_card_order", {
      p_order: id,
      p_owner: userId,
      p_approve: body.approve,
      p_by: userId,
      p_note: note,
      p_pay_to: profile.payout_wallet,
      p_window_s: PAY_WINDOW_S,
    });
    if (r.error) throw new Error(r.error.message);
    const out = r.data as { order?: OrderRow } & Partial<Breach>;
    if (out.error) {
      const why = refusal(out as Breach);
      // Over a limit: say so, and leave it in the queue to reject or to approve after raising the limit.
      throw new Invalid(out.error.startsWith("over_") ? `Can't approve: ${why.message.replace(/^That's/, "it's")}` : why.message, why.code, why.status === 403 ? 409 : why.status);
    }
    const order = out.order!;
    await audit(req, userId, { type: "operator", id: userId }, body.approve ? "order.approved" : "order.rejected", { type: "order", id }, {
      amount_cents: order.amount_cents,
      agent_id: order.agent_id,
      note,
    });
    emitOrderEvents([{ event: body.approve ? "order.approved" : "order.rejected", order }], order.agent_id, originOf(req));
    return Response.json({ order: orderForOperator(order) });
  } catch (e) {
    return fail(e);
  }
}
