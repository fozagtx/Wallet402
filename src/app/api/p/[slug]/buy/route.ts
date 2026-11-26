import { fail } from "@/lib/http";
import { centsToBase } from "@/lib/money";
import { confirmProductPurchase, productBySlug } from "@/lib/payments";
import { paymentHeader, paymentRequired, paymentResponseHeader, requirement, settle, X402Error } from "@/lib/x402";

export const maxDuration = 60;

/** x402 for agents: 402 with the price per read, then the full post as markdown once paid. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const p = await productBySlug(slug);
    if (!p.profiles.payout_wallet) throw new Error("The seller has no payout wallet.");
    const resource = { url: req.url, description: `Read: ${p.title}`, mimeType: "application/json" };
    const reqmt = await requirement(p.profiles.payout_wallet, centsToBase(p.price_cents), `read:${p.id}`);
    const header = paymentHeader(req);
    if (!header) return paymentRequired(resource, [reqmt]);
    let settled;
    try {
      settled = await settle(header, reqmt);
    } catch (e) {
      if (e instanceof X402Error) return paymentRequired(resource, [reqmt], `${e.reason}: ${e.message}`);
      throw e;
    }
    const { product, receipt } = await confirmProductPurchase(slug, settled.signature, "x402");
    return Response.json(
      { title: product.title, markdown: product.sections[0]?.body_md ?? "", original: product.sections[0]?.sources[0] ?? null, receipt, tx_ref: settled.signature },
      { headers: { "PAYMENT-RESPONSE": paymentResponseHeader(settled), "X-PAYMENT-RESPONSE": paymentResponseHeader(settled) } },
    );
  } catch (e) {
    return fail(e);
  }
}
