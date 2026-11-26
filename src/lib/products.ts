import "server-only";
import { buildProduct } from "@/lib/agent/tasks";
import { db, must, NotFound } from "@/lib/db/server";
import { scrape } from "@/lib/firecrawl";
import { Invalid } from "@/lib/http";
import { dollarsToCents } from "@/lib/money";
import type { ProductBrief } from "@/lib/schemas";

export type Section = { heading: string; body_md: string; sources: string[] };
export type ProductRow = {
  id: string;
  owner_id: string;
  slug: string;
  title: string;
  format: "guide" | "checklist" | "template" | "prompt-pack";
  skill: string | null;
  audience: string | null;
  summary: string | null;
  price_cents: number;
  status: "draft" | "listed" | "unlisted";
  sections: Section[];
  warnings: string[];
  brief_transcript: string | null;
  listed_at: string | null;
  created_at: string;
};

export async function getProduct(owner: string, id: string): Promise<ProductRow> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new NotFound("Product not found.");
  return must(await db().from("products").select("*").eq("id", id).eq("owner_id", owner).maybeSingle(), "Product") as ProductRow;
}

export async function productDetail(owner: string, id: string) {
  const product = await getProduct(owner, id);
  const [sources, sales] = await Promise.all([
    db().from("extractions").select("id, source_url, state, error, structured_json, created_at").eq("product_id", id).eq("owner_id", owner).order("created_at"),
    db().from("payments").select("provider, amount_base, state, confirmed_at").eq("product_id", id).order("confirmed_at", { ascending: false }),
  ]);
  return { product, sources: sources.data ?? [], sales: sales.data ?? [] };
}

const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "product";

export async function createProduct(owner: string, transcript: string, b: ProductBrief) {
  const suffix = crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
  const res = await db()
    .from("products")
    .insert({
      owner_id: owner,
      slug: `${slugify(b.skill ?? "product")}-${suffix}`,
      title: b.skill ? `${b.skill} ${b.format ?? "guide"}` : "",
      format: b.format ?? "guide",
      skill: b.skill,
      audience: b.audience,
      price_cents: b.price ? dollarsToCents(b.price) : 0,
      brief_transcript: transcript,
    })
    .select("*")
    .single();
  return must(res) as ProductRow;
}

/** Scrapes one past-work link with Firecrawl and keeps the page text for the build. */
export async function addSource(owner: string, id: string, url: string) {
  const p = await getProduct(owner, id);
  if (p.status === "listed") throw new Invalid("Unlist the product before changing its sources.");
  const { count } = await db().from("extractions").select("id", { count: "exact", head: true }).eq("product_id", id);
  if ((count ?? 0) >= 8) throw new Invalid("Up to 8 links per product.");
  const out = await scrape("past_work", url);
  const ins = await db()
    .from("extractions")
    .insert({
      owner_id: owner,
      product_id: id,
      job_type: "past_work",
      source_url: url,
      raw_text: out.state === "failed" ? null : out.raw,
      structured_json: out.state === "failed" ? null : out.data,
      state: out.state,
      error: out.state === "failed" ? out.error : null,
    })
    .select("id")
    .single();
  const row = must(ins);
  if (out.state !== "failed") {
    await db().from("product_sources").insert({ product_id: id, extraction_id: row.id, source_url: url });
  }
  return { id: row.id, state: out.state, error: out.state === "failed" ? out.error : null, title: out.state === "failed" ? null : out.title };
}

/** Keeps only citations to pages we actually scraped; a section citing nothing real is dropped. */
export function keepCitedSections(sections: Section[], scraped: string[]) {
  const known = new Set(scraped);
  const norm = (u: string) => u.replace(/\/$/, "");
  const knownNorm = new Set(scraped.map(norm));
  const kept: Section[] = [];
  const dropped: string[] = [];
  for (const s of sections) {
    const sources = s.sources.filter((u) => known.has(u) || knownNorm.has(norm(u)));
    if (sources.length && s.body_md.trim()) kept.push({ ...s, sources });
    else dropped.push(s.heading);
  }
  return { kept, dropped };
}

export async function build(owner: string, id: string) {
  const p = await getProduct(owner, id);
  if (p.status === "listed") throw new Invalid("Unlist the product before rebuilding it.");
  const ex = await db().from("extractions").select("source_url, raw_text, structured_json, state").eq("product_id", id).eq("owner_id", owner).neq("state", "failed");
  const sources = (ex.data ?? []).filter((e) => e.source_url && (e.raw_text ?? "").trim().length > 200);
  if (!sources.length) throw new Invalid("None of the links had enough readable content. Add a public page of your past work.", "thin");
  const built = await buildProduct({
    brief: p.brief_transcript ?? "",
    skill: p.skill,
    format: p.format,
    audience: p.audience,
    sources: sources.map((s) => ({ url: s.source_url!, summary: s.structured_json, markdown: s.raw_text ?? "" })),
  });
  const { kept, dropped } = keepCitedSections(built.sections, sources.map((s) => s.source_url!));
  const warnings = [...built.warnings, ...dropped.map((h) => `Dropped "${h}": it didn't cite a page that was read.`)];
  if (!kept.length) throw new Invalid("The material was too thin to build anything from. Add more links to your past work.", "thin");
  const res = await db()
    .from("products")
    .update({ title: built.title, summary: built.summary, sections: kept, warnings })
    .eq("id", id)
    .eq("owner_id", owner)
    .select("*")
    .single();
  return must(res) as ProductRow;
}

export type ProductPatch = Partial<Pick<ProductRow, "title" | "summary" | "price_cents" | "format" | "sections">>;

export async function editProduct(owner: string, id: string, patch: ProductPatch) {
  const p = await getProduct(owner, id);
  if (p.status === "listed") throw new Invalid("Unlist the product before editing it.");
  const u: Record<string, unknown> = {};
  if (typeof patch.title === "string") u.title = patch.title.trim().slice(0, 140);
  if (typeof patch.summary === "string") u.summary = patch.summary.trim().slice(0, 400);
  if (patch.price_cents !== undefined) {
    const c = Math.round(Number(patch.price_cents));
    if (!(c >= 0 && c <= 1_000_000)) throw new Invalid("Price must be between $0 and $10,000.");
    u.price_cents = c;
  }
  if (patch.format && ["guide", "checklist", "template", "prompt-pack"].includes(patch.format)) u.format = patch.format;
  if (Array.isArray(patch.sections)) {
    // Edited text keeps its original citations; a section can't gain a source that was never read.
    const allowed = new Set(p.sections.flatMap((s) => s.sources));
    u.sections = patch.sections.map((s) => ({
      heading: String(s.heading ?? "").slice(0, 200),
      body_md: String(s.body_md ?? ""),
      sources: (s.sources ?? []).filter((x) => allowed.has(x)),
    }));
  }
  return must(await db().from("products").update(u).eq("id", id).eq("owner_id", owner).select("*").single()) as ProductRow;
}

export async function setListed(owner: string, id: string, listed: boolean, payoutWallet: string | null) {
  const p = await getProduct(owner, id);
  if (listed) {
    if (!p.sections.length) throw new Invalid("Build the product first.");
    if (!(p.price_cents > 0)) throw new Invalid("Set a price first.");
    if (!p.title.trim()) throw new Invalid("Give it a title first.");
    if (!payoutWallet) throw new Invalid("Add your payout wallet first.", "no_wallet");
  }
  const res = await db()
    .from("products")
    .update(listed ? { status: "listed", listed_at: p.listed_at ?? new Date().toISOString() } : { status: "unlisted" })
    .eq("id", id)
    .eq("owner_id", owner)
    .select("*")
    .single();
  return must(res) as ProductRow;
}

/** What anyone may see before buying: no section bodies. */
export function publicPreview(p: { slug: string; title: string; summary: string | null; format: string; price_cents: number; sections: Section[]; profiles: { display_name: string; payout_wallet: string | null } }, origin: string) {
  return {
    slug: p.slug,
    title: p.title,
    summary: p.summary,
    format: p.format,
    price_cents: p.price_cents,
    currency: "USD",
    paid_in: "USDC (Solana devnet)",
    seller: p.profiles.display_name || "A freelancer",
    payout_wallet: p.profiles.payout_wallet,
    sections: p.sections.map((s) => s.heading),
    sources: [...new Set(p.sections.flatMap((s) => s.sources))],
    page: `${origin}/p/${p.slug}`,
    x402: `${origin}/api/p/${p.slug}/buy`,
  };
}
