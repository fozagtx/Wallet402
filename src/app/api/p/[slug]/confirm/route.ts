import { fail, Invalid } from "@/lib/http";
import { confirmProductPurchase } from "@/lib/payments";

/** A human buyer posts the signature Pollar returned; once the chain shows the payment, they get the product. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { signature } = await req.json();
    if (!signature) throw new Invalid("Missing the transaction signature.");
    const { product, receipt } = await confirmProductPurchase((await params).slug, String(signature).trim(), "pollar");
    return Response.json({ title: product.title, summary: product.summary, sections: product.sections, receipt });
  } catch (e) {
    return fail(e);
  }
}
