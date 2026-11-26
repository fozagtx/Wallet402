import "server-only";
import { db, must, NotFound } from "@/lib/db/server";
import { scrapeArticle } from "@/lib/firecrawl";
import { Invalid } from "@/lib/http";
import { teaserOf, wordCount } from "@/lib/teaser";

// A gated post lives in the `products` table: `summary` is the free teaser, the one
// section holds the full post as markdown, and its source is the original URL.

export type Section = { heading: string; body_md: string; sources: string[] };
export type PostRow = {
  id: string;
  owner_id: string;
  slug: string;
  title: string;
  summary: string | null;
  price_cents: number;
  status: "draft" | "listed" | "unlisted";
  sections: Section[];
  listed_at: string | null;
  created_at: string;
};

export const MIN_PRICE_CENTS = 1;
export const MAX_PRICE_CENTS = 100_00;

export const originalUrl = (p: Pick<PostRow, "sections">) => p.sections[0]?.sources[0] ?? null;

export async function getPost(owner: string, id: string): Promise<PostRow> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new NotFound("Post not found.");
  return must(await db().from("products").select("*").eq("id", id).eq("owner_id", owner).maybeSingle(), "Post") as PostRow;
}

export async function postDetail(owner: string, id: string) {
  const post = await getPost(owner, id);
  const sales = await db().from("payments").select("provider, amount_base, payer, state, confirmed_at, provider_ref").eq("product_id", id).order("confirmed_at", { ascending: false });
  return { post, sales: sales.data ?? [], words: wordCount(post.sections[0]?.body_md ?? "") };
}

const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "post";

function checkPrice(cents: unknown) {
  const c = Math.round(Number(cents));
  if (!(c >= MIN_PRICE_CENTS && c <= MAX_PRICE_CENTS)) throw new Invalid("The price per read must be between $0.01 and $100.");
  return c;
}

/** Reads one post with Firecrawl and stores it gated (or as a draft if there's no payout wallet yet). */
export async function importPost(owner: string, url: string, priceCents: number, payoutWallet: string | null) {
  const price = checkPrice(priceCents);
  const existing = await db().from("extractions").select("product_id").eq("owner_id", owner).eq("source_url", url).eq("state", "done").not("product_id", "is", null).limit(1).maybeSingle();
  if (existing.data?.product_id) {
    const p = await db().from("products").select("id, slug, title").eq("id", existing.data.product_id).maybeSingle();
    if (p.data) return { ...p.data, duplicate: true };
  }
  const a = await scrapeArticle(url);
  const suffix = crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
  const listed = !!payoutWallet;
  const ins = await db()
    .from("products")
    .insert({
      owner_id: owner,
      slug: `${slugify(a.title)}-${suffix}`,
      title: a.title.slice(0, 200),
      format: "guide",
      summary: teaserOf(a.markdown) || a.description,
      price_cents: price,
      status: listed ? "listed" : "draft",
      listed_at: listed ? new Date().toISOString() : null,
      sections: [{ heading: a.title, body_md: a.markdown, sources: [url] }],
    })
    .select("id, slug, title")
    .single();
  const post = must(ins);
  await db().from("extractions").insert({ owner_id: owner, product_id: post.id, job_type: "past_work", source_url: url, raw_text: a.markdown, state: "done" });
  return { ...post, duplicate: false };
}

export async function editPost(owner: string, id: string, patch: { title?: string; summary?: string; price_cents?: number }) {
  await getPost(owner, id);
  const u: Record<string, unknown> = {};
  if (typeof patch.title === "string" && patch.title.trim()) u.title = patch.title.trim().slice(0, 200);
  if (typeof patch.summary === "string") u.summary = patch.summary.trim().slice(0, 2000);
  if (patch.price_cents !== undefined) u.price_cents = checkPrice(patch.price_cents);
  return must(await db().from("products").update(u).eq("id", id).eq("owner_id", owner).select("*").single()) as PostRow;
}

/** Gate on = listed (paid reads). Gate off = unlisted. */
export async function setGate(owner: string, id: string, on: boolean, payoutWallet: string | null) {
  const p = await getPost(owner, id);
  if (on && !payoutWallet) throw new Invalid("Add your payout wallet first.", "no_wallet");
  const res = await db()
    .from("products")
    .update(on ? { status: "listed", listed_at: p.listed_at ?? new Date().toISOString() } : { status: "unlisted" })
    .eq("id", id)
    .eq("owner_id", owner)
    .select("*")
    .single();
  return must(res) as PostRow;
}

/** What anyone may see before paying: the teaser, never the full post. */
export function publicPreview(
  p: { slug: string; title: string; summary: string | null; price_cents: number; sections: Section[]; profiles: { display_name: string; payout_wallet: string | null } },
  origin: string,
) {
  return {
    slug: p.slug,
    title: p.title,
    teaser: p.summary,
    words: wordCount(p.sections[0]?.body_md ?? ""),
    price_cents: p.price_cents,
    currency: "USD",
    paid_in: "USDC (Solana devnet)",
    author: p.profiles.display_name || "An independent writer",
    original: originalUrl(p),
    payout_wallet: p.profiles.payout_wallet,
    page: `${origin}/p/${p.slug}`,
    x402: `${origin}/api/p/${p.slug}/buy`,
  };
}
