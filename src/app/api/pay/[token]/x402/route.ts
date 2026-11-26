import { db } from "@/lib/db/server";
import { fail } from "@/lib/http";
import { centsToBase } from "@/lib/money";
import { confirmInvoicePayment, invoiceByToken } from "@/lib/payments";
import { paymentHeader, paymentRequired, paymentResponseHeader, requirement, settle, X402Error } from "@/lib/x402";

export const maxDuration = 60;

/**
 * The same invoice, for an AI agent payer. GET without a payment → 402 with x402
 * requirements. GET with PAYMENT-SIGNATURE (or X-PAYMENT) → checked, settled by the
 * facilitator, confirmed on chain like any other payment → 200 with the invoice.
 */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const inv = await invoiceByToken(token);
    const pub = (await db().rpc("public_invoice", { p_token: token })).data;
    if (inv.status === "paid") return Response.json({ status: "paid", invoice: pub, tx_ref: inv.tx_ref });
    if (!inv.profiles.payout_wallet) throw new Error("The freelancer has no payout wallet.");

    const resource = { url: req.url, description: `Invoice ${inv.number}`, mimeType: "application/json" };
    const reqmt = await requirement(inv.profiles.payout_wallet, centsToBase(inv.total_cents), `invoice:${inv.id}`);
    const header = paymentHeader(req);
    if (!header) return paymentRequired(resource, [reqmt]);

    let settled;
    try {
      settled = await settle(header, reqmt);
    } catch (e) {
      if (e instanceof X402Error) return paymentRequired(resource, [reqmt], `${e.reason}: ${e.message}`);
      throw e;
    }
    const result = await confirmInvoicePayment(token, settled.signature, "x402");
    return Response.json(
      { ...result, invoice: (await db().rpc("public_invoice", { p_token: token })).data },
      { status: result.state === "paid" ? 200 : 402, headers: { "PAYMENT-RESPONSE": paymentResponseHeader(settled), "X-PAYMENT-RESPONSE": paymentResponseHeader(settled) } },
    );
  } catch (e) {
    return fail(e);
  }
}
