import { db } from "@/lib/db/server";
import { fail } from "@/lib/http";
import { owner } from "@/lib/session";

export async function GET(req: Request) {
  try {
    const { userId } = await owner(req);
    const res = await db()
      .from("invoices")
      .select("id, number, status, total_cents, due_date, client_hint, work_title, payment_link, paid_at, tx_ref, created_at, clients(legal_name), payments(provider, state)")
      .eq("owner_id", userId)
      .order("created_at", { ascending: false })
      .limit(200);
    if (res.error) throw new Error(res.error.message);
    return Response.json({ invoices: res.data });
  } catch (e) {
    return fail(e);
  }
}
