import { PHASES } from "@/lib/agents/policy";
import { ORDER_COLUMNS } from "@/lib/agents/server";
import { db } from "@/lib/db/server";
import { fail } from "@/lib/http";
import { owner } from "@/lib/session";

/** Card orders across the fleet: ?phase=awaiting_approval,paid &agent=<id> &limit=100 */
export async function GET(req: Request) {
  try {
    const { userId } = await owner(req);
    await db().rpc("expire_orders", { p_owner: userId, p_agent: null });
    const url = new URL(req.url);
    const phases = (url.searchParams.get("phase") ?? "").split(",").filter((p) => (PHASES as readonly string[]).includes(p));
    const agent = url.searchParams.get("agent");
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 100, 1), 200);
    let q = db().from("card_orders").select(`${ORDER_COLUMNS}, agents!inner(name, group_id, brand)`).eq("owner_id", userId);
    if (phases.length) q = q.in("phase", phases);
    if (agent && /^[0-9a-f-]{36}$/i.test(agent)) q = q.eq("agent_id", agent);
    const res = await q.order("created_at", { ascending: false }).limit(limit);
    if (res.error) throw new Error(res.error.message);
    return Response.json({ orders: res.data });
  } catch (e) {
    return fail(e);
  }
}
