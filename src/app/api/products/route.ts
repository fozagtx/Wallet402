import { db } from "@/lib/db/server";
import { fail } from "@/lib/http";
import { owner } from "@/lib/session";

export async function GET(req: Request) {
  try {
    const { userId } = await owner(req);
    const res = await db()
      .from("products")
      .select("id, slug, title, format, price_cents, status, created_at, payments(provider, state)")
      .eq("owner_id", userId)
      .order("created_at", { ascending: false });
    if (res.error) throw new Error(res.error.message);
    return Response.json({ products: res.data });
  } catch (e) {
    return fail(e);
  }
}
