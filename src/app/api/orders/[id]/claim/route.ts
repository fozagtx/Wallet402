import { CARD_LIMIT_FREQUENCY, cardLimitAmount } from "@/lib/config";
import { db } from "@/lib/db/server";
import { fail, Invalid } from "@/lib/http";
import { owner } from "@/lib/session";

/**
 * The card desk (the operator's signed-in dashboard) takes a paid order to issue.
 * Returns what the browser needs to issue the card through Pollar and seal it to the
 * agent: the amount and limit, the agent's name and its X25519 key. Only one tab wins.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/claim">) {
  try {
    const { userId, profile } = await owner(req);
    const { id } = await ctx.params;
    const r = await db().rpc("claim_order_for_issuing", { p_order: id, p_owner: userId });
    if (r.error) throw new Error(r.error.message);
    const out = r.data as { error?: string; order?: { id: string; amount_cents: number; agent_id: string; attempts: number }; agent?: { id: string; name: string; seal_public_key: string | null } };
    if (out.error) throw new Invalid("Another tab is already issuing this card, or it isn't paid.", "not_claimable", 409);
    const o = out.order!;
    return Response.json({
      order: { id: o.id, amount_cents: o.amount_cents, agent_id: o.agent_id, attempts: o.attempts },
      agent: out.agent,
      issuer: profile.card_issuer,
      limit: { amount: cardLimitAmount(o.amount_cents), frequency: CARD_LIMIT_FREQUENCY },
    });
  } catch (e) {
    return fail(e);
  }
}
