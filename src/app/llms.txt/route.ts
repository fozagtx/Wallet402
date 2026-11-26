import { db } from "@/lib/db/server";

/** llms.txt for agents: every gated post, its price per read, and where to pay over x402. */
export async function GET(req: Request) {
  const origin = new URL(req.url).origin;
  const res = await db()
    .from("products")
    .select("slug, title, price_cents, profiles!inner(display_name)")
    .eq("status", "listed")
    .order("listed_at", { ascending: false })
    .limit(500);
  const posts = (res.data ?? []) as unknown as { slug: string; title: string; price_cents: number; profiles: { display_name: string } }[];
  const lines = [
    "# TalkTuapay",
    "",
    "> Independent writers' posts, readable by AI agents for a small price per read in USDC on Solana (devnet), paid over x402.",
    "",
    "Each link below answers HTTP 402 with x402 payment requirements. Pay, then repeat the request with the PAYMENT-SIGNATURE header to get the full post as markdown.",
    `Machine-readable catalog: ${origin}/api/catalog`,
    "",
    "## Posts",
    "",
    ...posts.map((p) => `- [${p.title.replace(/[[\]]/g, "")}](${origin}/api/p/${p.slug}/buy): $${(p.price_cents / 100).toFixed(2)} per read, by ${p.profiles.display_name || "an independent writer"}`),
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
