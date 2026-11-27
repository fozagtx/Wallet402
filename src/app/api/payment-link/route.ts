import { db, must, randomToken } from "@/lib/db/server";
import { fail, Invalid } from "@/lib/http";
import { getInvoice, needsChoice } from "@/lib/invoices";
import { owner } from "@/lib/session";

/** Confirm: the draft becomes sent and gets its payment link. */
export async function POST(req: Request) {
  try {
    const { userId, profile } = await owner(req);
    const { invoice_id } = await req.json();
    const inv = await getInvoice(userId, String(invoice_id));
    if (inv.status === "sent" && inv.payment_link) return Response.json({ payment_link: inv.payment_link, pay_token: inv.pay_token });
    if (inv.status !== "draft") throw new Invalid("This invoice can't be sent.");
    if (needsChoice(inv)) throw new Invalid("The spoken total and the source total differ. Pick one first.", "mismatch");
    if (!(inv.total_cents > 0)) throw new Invalid("The invoice total is 0. Add the amount first.", "no_total");
    if (!inv.due_date) throw new Invalid("Set a due date first.", "no_due_date");
    if (!profile.payout_wallet) throw new Invalid("Add your payout wallet first.", "no_wallet");
    const client = inv.client_id ? (await db().from("clients").select("legal_name").eq("id", inv.client_id).maybeSingle()).data : null;
    if (!client?.legal_name && !inv.client_hint) throw new Invalid("Add the client's name first.", "no_client");

    const token = randomToken();
    const link = `${new URL(req.url).origin}/pay/${token}`;
    const res = await db()
      .from("invoices")
      .update({ status: "sent", pay_token: token, payment_link: link, sent_at: new Date().toISOString() })
      .eq("id", inv.id)
      .eq("owner_id", userId)
      .eq("status", "draft")
      .select("payment_link, pay_token")
      .single();
    return Response.json(must(res));
  } catch (e) {
    return fail(e);
  }
}
