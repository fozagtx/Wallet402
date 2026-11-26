import { db } from "@/lib/db/server";
import { fail } from "@/lib/http";
import { publicPreview, type Section } from "@/lib/products";

/** Machine-readable catalog of listed products, so agents can find something to buy over x402. */
export async function GET(req: Request) {
  try {
    const res = await db()
      .from("products")
      .select("slug, title, summary, format, price_cents, sections, profiles!inner(display_name, payout_wallet)")
      .eq("status", "listed")
      .order("listed_at", { ascending: false })
      .limit(100);
    if (res.error) throw new Error(res.error.message);
    const origin = new URL(req.url).origin;
    return Response.json({
      x402Version: 2,
      products: (res.data ?? []).map((p) => publicPreview(p as unknown as Parameters<typeof publicPreview>[0] & { sections: Section[] }, origin)),
    });
  } catch (e) {
    return fail(e);
  }
}
