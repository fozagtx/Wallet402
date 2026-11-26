import { fail } from "@/lib/http";
import { productByReceipt } from "@/lib/payments";

/** Re-open a purchase with its receipt. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const receipt = new URL(req.url).searchParams.get("receipt") ?? "";
    const p = await productByReceipt((await params).slug, receipt);
    return Response.json({ title: p.title, summary: p.summary, sections: p.sections, receipt }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return fail(e);
  }
}
