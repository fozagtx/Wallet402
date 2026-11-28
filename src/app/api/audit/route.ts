import { db } from "@/lib/db/server";
import { fail } from "@/lib/http";
import { owner } from "@/lib/session";

/**
 * The audit log, newest first. ?q= searches the action, target, actor, IP, user agent
 * and details; ?actor=operator|agent|system; ?target=<id>; ?before=<id> pages back.
 */
export async function GET(req: Request) {
  try {
    const { userId } = await owner(req);
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") ?? "").trim().slice(0, 80);
    const actor = url.searchParams.get("actor");
    const target = url.searchParams.get("target");
    const before = Number(url.searchParams.get("before"));
    let query = db().from("audit_log").select("*").eq("owner_id", userId);
    if (actor === "operator" || actor === "agent" || actor === "system") query = query.eq("actor_type", actor);
    if (target && /^[\w-]{1,64}$/.test(target)) query = query.eq("target_id", target);
    if (Number.isSafeInteger(before) && before > 0) query = query.lt("id", before);
    if (q) {
      // PostgREST `or` filter: strip characters that would change its syntax.
      const s = q.replace(/[,()*%\\"]/g, " ").trim();
      if (s) query = query.or(["action", "target_id", "actor_id", "ip", "user_agent", "details_text"].map((c) => `${c}.ilike.*${s}*`).join(","));
    }
    const res = await query.order("id", { ascending: false }).limit(100);
    if (res.error) throw new Error(res.error.message);
    return Response.json({ entries: res.data });
  } catch (e) {
    return fail(e);
  }
}
