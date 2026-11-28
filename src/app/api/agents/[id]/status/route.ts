import { audit } from "@/lib/audit";
import { refusal, type Breach } from "@/lib/agents/policy";
import { emitOrderEvents, originOf, type OrderRow } from "@/lib/agents/server";
import { broadcast, db } from "@/lib/db/server";
import { fail, Invalid } from "@/lib/http";
import { owner } from "@/lib/session";

/**
 * The kill switch. { status: "suspended" } refuses the agent's next request at the API,
 * and cancels its orders still waiting for approval or payment in the same transaction.
 * { status: "active" } resumes it.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/agents/[id]/status">) {
  try {
    const { userId, profile } = await owner(req);
    const { id } = await ctx.params;
    const body = (await req.json().catch(() => ({}))) as { status?: string };
    if (body.status !== "active" && body.status !== "suspended") throw new Invalid('Send status "active" or "suspended".', "bad_status");
    const r = await db().rpc("set_agent_status", { p_agent: id, p_owner: userId, p_status: body.status });
    if (r.error) throw new Error(r.error.message);
    const out = r.data as { agent?: { id: string; status: string }; cancelled?: string[] } & Partial<Breach>;
    if (out.error) {
      const why = refusal(out as Breach);
      throw new Invalid(why.message, why.code, why.status);
    }
    const cancelled = out.cancelled ?? [];
    await audit(req, userId, { type: "operator", id: userId }, body.status === "suspended" ? "agent.suspended" : "agent.resumed", { type: "agent", id }, { cancelled_orders: cancelled });
    await broadcast(profile.realtime_key, "agent", { id, status: body.status });
    if (cancelled.length) {
      const rows = await db().from("card_orders").select("*").in("id", cancelled);
      emitOrderEvents(((rows.data ?? []) as OrderRow[]).map((order) => ({ event: "order.cancelled" as const, order })), id, originOf(req));
    }
    return Response.json({ agent: out.agent, cancelled });
  } catch (e) {
    return fail(e);
  }
}
