import "server-only";
import { db } from "@/lib/db/server";

// The audit log: every mutation, who made it, when, from what IP and user agent.
// The table is append-only (a trigger refuses updates and deletes).

export type Actor = { type: "operator" | "agent" | "system"; id: string };

export function requestMeta(req: Request | null) {
  if (!req) return { ip: null, user_agent: null };
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return { ip: fwd || req.headers.get("x-real-ip") || null, user_agent: req.headers.get("user-agent")?.slice(0, 300) ?? null };
}

export async function audit(
  req: Request | null,
  ownerId: string,
  actor: Actor,
  action: string,
  target?: { type: string; id: string } | null,
  details: Record<string, unknown> = {},
) {
  const res = await db()
    .from("audit_log")
    .insert({ owner_id: ownerId, actor_type: actor.type, actor_id: actor.id, action, target_type: target?.type ?? null, target_id: target?.id ?? null, details, ...requestMeta(req) });
  if (res.error) console.error("[audit]", action, res.error.message);
}
