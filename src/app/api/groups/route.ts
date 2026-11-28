import { audit } from "@/lib/audit";
import { db } from "@/lib/db/server";
import { fail, Invalid } from "@/lib/http";
import { owner } from "@/lib/session";

export async function GET(req: Request) {
  try {
    const { userId } = await owner(req);
    const res = await db().from("agent_groups").select("id, name, created_at").eq("owner_id", userId).order("name");
    if (res.error) throw new Error(res.error.message);
    return Response.json({ groups: res.data });
  } catch (e) {
    return fail(e);
  }
}

/** A group to organise agents by purpose, owner or environment. */
export async function POST(req: Request) {
  try {
    const { userId } = await owner(req);
    const body = (await req.json().catch(() => ({}))) as { name?: unknown };
    const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
    if (!name || name.length > 40) throw new Invalid("Name the group, up to 40 characters.", "bad_name");
    const res = await db().from("agent_groups").insert({ owner_id: userId, name }).select("id, name, created_at").single();
    if (res.error) {
      if (res.error.code === "23505") throw new Invalid("You already have a group with that name.", "duplicate", 409);
      throw new Error(res.error.message);
    }
    await audit(req, userId, { type: "operator", id: userId }, "group.created", { type: "group", id: res.data.id }, { name });
    return Response.json({ group: res.data }, { status: 201 });
  } catch (e) {
    return fail(e);
  }
}
