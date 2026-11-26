import { fail } from "@/lib/http";
import { productBySlug } from "@/lib/payments";
import { publicPreview } from "@/lib/products";

/** Public preview of a listed product. The body is only sold, never shown here. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const p = await productBySlug((await params).slug);
    return Response.json(publicPreview(p, new URL(req.url).origin), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return fail(e);
  }
}
