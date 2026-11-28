import { audit } from "@/lib/audit";
import { emitOrderEvents, originOf, type OrderRow } from "@/lib/agents/server";
import { db } from "@/lib/db/server";
import { fail, Invalid } from "@/lib/http";
import { isSealed } from "@/lib/seal";
import { owner } from "@/lib/session";

const digits = (v: unknown, n: number[]) => (typeof v === "string" && n.includes(v.length) && /^\d+$/.test(v) ? v : null);

/**
 * The desk issued the card and sealed it to the agent. Pennypay stores the sealed box
 * (it can't open it) plus the last four digits and expiry for the dashboard.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/issued">) {
  try {
    const { userId } = await owner(req);
    const { id } = await ctx.params;
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    if (!isSealed(body.sealed)) throw new Invalid("The sealed card is missing or malformed.", "bad_sealed");
    if (body.issuer !== "pollar" && body.issuer !== "demo") throw new Invalid("Unknown card issuer.", "bad_issuer");
    const last4 = digits(body.last4, [4]);
    const expMonth = digits(body.exp_month, [1, 2]);
    const expYear = digits(body.exp_year, [2, 4]);
    if (!last4 || !expMonth || !expYear) throw new Invalid("Send the card's last four digits and expiry.", "bad_card");
    const now = new Date().toISOString();
    const res = await db()
      .from("card_orders")
      .update({
        phase: "ready",
        issuer: body.issuer,
        card_ref: typeof body.card_ref === "string" ? body.card_ref.slice(0, 120) : null,
        last4,
        exp_month: expMonth.padStart(2, "0"),
        exp_year: expYear,
        sealed_card: body.sealed,
        ready_at: now,
        error: null,
        updated_at: now,
      })
      .eq("id", id)
      .eq("owner_id", userId)
      .eq("phase", "issuing")
      .select("*")
      .maybeSingle();
    if (res.error) throw new Error(res.error.message);
    if (!res.data) throw new Invalid("This order isn't being issued (another tab may have finished it).", "not_issuing", 409);
    const order = res.data as OrderRow;
    await audit(req, userId, { type: "operator", id: userId }, "card.issued", { type: "order", id }, {
      agent_id: order.agent_id,
      issuer: order.issuer,
      card_ref: order.card_ref,
      last4,
      amount_cents: order.amount_cents,
    });
    emitOrderEvents([{ event: "card.ready", order }], order.agent_id, originOf(req));
    const { sealed_card: _s, ...safe } = order;
    void _s;
    return Response.json({ order: safe });
  } catch (e) {
    return fail(e);
  }
}
