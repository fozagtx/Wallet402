import { fail } from "@/lib/http";
import { productByReceipt } from "@/lib/payments";

/** Re-open a paid post with its receipt. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const receipt = new URL(req.url).searchParams.get("receipt") ?? "";
    const p = await productByReceipt((await params).slug, receipt);
    return Response.json({ title: p.title, markdown: p.sections[0]?.body_md ?? "", original: p.sections[0]?.sources[0] ?? null, receipt }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return fail(e);
  }
}
