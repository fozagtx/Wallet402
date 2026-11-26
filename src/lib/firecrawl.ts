import "server-only";

// Firecrawl does two jobs: list the posts on a writer's site (map), and read one
// post as clean markdown (scrape). https://docs.firecrawl.dev
const API = "https://api.firecrawl.dev/v2";

const key = () => {
  const k = process.env.FIRECRAWL_API_KEY;
  if (!k) throw new Error("Firecrawl isn't set up (FIRECRAWL_API_KEY).");
  return k;
};

export type Candidate = { url: string; title: string | null };

/** "A Complete Guide to useEffect — overreacted" → "A Complete Guide to useEffect". */
export const cleanTitle = (t: string) => t.replace(/\s+[|·–—-]\s+[^|·–—-]+$/, "").trim();

// Pages that are almost never a post.
const NOT_A_POST = /\/(tag|tags|category|categories|author|authors|page|search|about|contact|privacy|terms|login|signin|signup|subscribe|archive|feed|rss|sitemap|cdn-cgi|comments|comment)(\/|$)|\.(xml|png|jpe?g|gif|svg|webp|pdf|css|js)$/i;

/** Lists likely post URLs on the writer's site, same host only, newest-looking first. */
export async function mapSite(siteUrl: string, limit = 40): Promise<Candidate[]> {
  const res = await fetch(`${API}/map`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ url: siteUrl, limit: 200 }),
    signal: AbortSignal.timeout(60_000),
  });
  const body = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string; links?: (string | { url: string; title?: string })[] };
  if (!res.ok || !body.success) throw new Error(body.error || `Firecrawl couldn't map that site (${res.status}).`);
  const host = new URL(siteUrl).hostname.replace(/^www\./, "");
  const root = new URL(siteUrl);
  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const l of body.links ?? []) {
    const url = typeof l === "string" ? l : l.url;
    const title = typeof l === "string" ? null : l.title ? cleanTitle(l.title) : null;
    let u: URL;
    try {
      u = new URL(url);
    } catch {
      continue;
    }
    if (u.hostname.replace(/^www\./, "") !== host) continue;
    if (u.pathname === "/" || u.pathname === root.pathname || NOT_A_POST.test(u.pathname)) continue;
    if (u.pathname.split("/").filter(Boolean).length === 0) continue;
    const clean = `${u.origin}${u.pathname}`.replace(/\/$/, "");
    if (seen.has(clean)) continue;
    seen.add(clean);
    out.push({ url: clean, title });
    if (out.length >= limit) break;
  }
  return out;
}

export type Article = { url: string; title: string; description: string | null; markdown: string };

/** Reads one post as markdown. Login-only or empty pages fail with a plain reason. */
export async function scrapeArticle(url: string): Promise<Article> {
  const res = await fetch(`${API}/scrape`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ url, formats: ["markdown"], onlyMainContent: true, timeout: 45_000 }),
    signal: AbortSignal.timeout(55_000),
  });
  const body = (await res.json().catch(() => ({}))) as {
    success?: boolean;
    error?: string;
    data?: { markdown?: string; metadata?: { title?: string; description?: string; statusCode?: number } };
  };
  if (!res.ok || !body.success || !body.data) throw new Error(body.error || `Firecrawl couldn't read ${url} (${res.status}).`);
  const status = body.data.metadata?.statusCode;
  if (status && status >= 400) throw new Error(status === 401 || status === 403 ? "That page needs a login." : `That page returned ${status}.`);
  const markdown = (body.data.markdown ?? "").trim();
  if (markdown.length < 400) throw new Error("That page has almost no text, so it's probably not a post.");
  const title = cleanTitle(body.data.metadata?.title ?? "") || firstHeading(markdown) || url;
  return { url, title, description: body.data.metadata?.description ?? null, markdown };
}

function firstHeading(md: string) {
  return md.match(/^#{1,2}\s+(.+)$/m)?.[1]?.trim() ?? null;
}
