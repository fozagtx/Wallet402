import { fail, Invalid } from "@/lib/http";
import { confirmProductPurchase } from "@/lib/payments";

/** A person posts the signature Pollar returned; once the chain shows the payment, they get the full post. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { signature } = await req.json();
    if (!signature) throw new Invalid("Missing the transaction signature.");
    const { product, receipt } = await confirmProductPurchase((await params).slug, String(signature).trim(), "pollar");
    return Response.json({ title: product.title, markdown: product.sections[0]?.body_md ?? "", original: product.sections[0]?.sources[0] ?? null, receipt });
  } catch (e) {
    return fail(e);
  }
}
