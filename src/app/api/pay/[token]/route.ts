import { db, NotFound } from "@/lib/db/server";
import { fail } from "@/lib/http";

/** Public: only what a payer needs (amount, line items, proof link, freelancer name). */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const res = await db().rpc("public_invoice", { p_token: token });
    if (res.error) throw new Error(res.error.message);
    if (!res.data) throw new NotFound("This payment link doesn't exist or was cancelled.");
    return Response.json(res.data, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return fail(e);
  }
}
