import { audit } from "@/lib/audit";
import { db } from "@/lib/db/server";
import { fail, Invalid } from "@/lib/http";
import { owner } from "@/lib/session";

/** Deletes a group; its agents stay, ungrouped. */
export async function DELETE(req: Request, ctx: RouteContext<"/api/groups/[id]">) {
  try {
    const { userId } = await owner(req);
    const { id } = await ctx.params;
    const res = await db().from("agent_groups").delete().eq("id", id).eq("owner_id", userId).select("name").maybeSingle();
    if (res.error) throw new Error(res.error.message);
    if (!res.data) throw new Invalid("Group not found.", "not_found", 404);
    await audit(req, userId, { type: "operator", id: userId }, "group.deleted", { type: "group", id }, { name: res.data.name });
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
