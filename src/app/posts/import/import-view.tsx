"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Container, ErrorLine, hostOf, Panel, SignedOut } from "@/components/shell";
import { useApi } from "@/lib/client";
import { useAccount } from "@/lib/pollar/useAccount";

type Candidate = { url: string; title: string | null };
type Result = { state: "waiting" | "reading" | "done" | "failed"; error?: string; title?: string; duplicate?: boolean };

const PRICES = [1, 2, 5, 10, 25];

/** Import: paste your site, Firecrawl lists your posts, pick the ones AI should pay to read. */
export default function ImportView() {
  const { isAuthenticated } = useAccount();
  const { call } = useApi();
  const router = useRouter();
  const [site, setSite] = useState("");
  const [found, setFound] = useState<Candidate[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [price, setPrice] = useState(5);
  const [results, setResults] = useState<Record<string, Result>>({});
  const [step, setStep] = useState<"idle" | "finding" | "importing" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function find() {
    setError(null);
    setFound(null);
    setStep("finding");
    try {
      const r = await call<{ posts: Candidate[] }>("/api/import/map", { url: site.trim() });
      setFound(r.posts);
      setPicked(new Set(r.posts.slice(0, 10).map((p) => p.url)));
      if (!r.posts.length) setError("No posts found there. Try your blog's home page, or paste a single post link.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setStep("idle");
    }
  }

  async function importPicked() {
    const urls = [...picked];
    if (!urls.length) return setError("Pick at least one post.");
    setError(null);
    setStep("importing");
    setResults(Object.fromEntries(urls.map((u) => [u, { state: "waiting" as const }])));
    // Three at a time keeps Firecrawl and the browser happy.
    const queue = [...urls];
    const worker = async () => {
      for (let u = queue.shift(); u; u = queue.shift()) {
        const url = u;
        setResults((r) => ({ ...r, [url]: { state: "reading" } }));
        try {
          const out = await call<{ title: string; duplicate: boolean }>("/api/import", { url, price_cents: price });
          setResults((r) => ({ ...r, [url]: { state: "done", title: out.title, duplicate: out.duplicate } }));
        } catch (e) {
          setResults((r) => ({ ...r, [url]: { state: "failed", error: (e as Error).message } }));
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    setStep("done");
  }

  if (!isAuthenticated) return <SignedOut what="import your posts" />;

  const singlePost = (() => {
    try {
      return new URL(site.trim()).pathname.split("/").filter(Boolean).length >= 1;
    } catch {
      return false;
    }
  })();
  const done = Object.values(results).filter((r) => r.state === "done").length;

  return (
    <Container narrow>
      <h1 className="text-[28px] font-semibold tracking-tight">Import your posts</h1>
      <p className="mt-1 text-sm text-muted">Paste your blog, newsletter or docs site. Firecrawl finds your posts; you pick which ones AI agents pay to read.</p>

      <div className="mt-6 flex flex-col gap-4">
        <Panel title="Your site">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              inputMode="url"
              value={site}
              onChange={(e) => setSite(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && site.trim() && find()}
              placeholder="https://yourblog.com"
              className="min-h-11 flex-1 rounded-xl border border-line bg-paper/40 px-3 text-[15px] outline-none focus:border-ink"
            />
            <Button onClick={find} disabled={!site.trim() || step !== "idle"}>
              {step === "finding" ? "Finding posts…" : "Find posts"}
            </Button>
          </div>
          {singlePost && !found ? (
            <button className="mt-2 min-h-11 text-xs text-muted underline underline-offset-2" onClick={() => (setFound([{ url: site.trim(), title: null }]), setPicked(new Set([site.trim()])))}>
              That’s a single post: import just this one
            </button>
          ) : null}
        </Panel>

        {found && found.length ? (
          <Panel
            title={`${found.length} post${found.length === 1 ? "" : "s"} found · ${picked.size} picked`}
            right={
              <button className="min-h-11 text-xs text-muted underline" onClick={() => setPicked(picked.size === found.length ? new Set() : new Set(found.map((f) => f.url)))}>
                {picked.size === found.length ? "Pick none" : "Pick all"}
              </button>
            }
          >
            <ul className="flex max-h-[360px] flex-col gap-1 overflow-y-auto">
              {found.map((f) => {
                const r = results[f.url];
                return (
                  <li key={f.url}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-sunk">
                      <input
                        type="checkbox"
                        checked={picked.has(f.url)}
                        disabled={step !== "idle"}
                        onChange={(e) => {
                          const next = new Set(picked);
                          if (e.target.checked) next.add(f.url);
                          else next.delete(f.url);
                          setPicked(next);
                        }}
                        className="h-4 w-4 accent-[#1d1730]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px]">{r?.title || f.title || hostOf(f.url)}</span>
                        <span className="mono block truncate text-[11px] text-muted">{hostOf(f.url)}</span>
                      </span>
                      {r ? (
                        <span className={`shrink-0 text-[11px] ${r.state === "done" ? "text-ok" : r.state === "failed" ? "text-alert" : "text-muted"}`}>
                          {r.state === "done" ? (r.duplicate ? "already in" : "gated") : r.state === "failed" ? r.error : r.state === "reading" ? "reading…" : "waiting"}
                        </span>
                      ) : null}
                    </label>
                  </li>
                );
              })}
            </ul>
          </Panel>
        ) : null}

        {found && found.length ? (
          <Panel title="Price per read">
            <div className="flex flex-wrap gap-2">
              {PRICES.map((c) => (
                <button
                  key={c}
                  onClick={() => setPrice(c)}
                  disabled={step !== "idle"}
                  className={`min-h-11 rounded-full px-4 text-sm font-medium ${price === c ? "bg-ink text-surface" : "border border-line bg-surface text-ink hover:bg-sunk"}`}
                >
                  ${(c / 100).toFixed(2)}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">What one AI agent (or person) pays to read one full post, in USDC. You can change it per post later.</p>
          </Panel>
        ) : null}

        <ErrorLine>{error}</ErrorLine>

        {found && found.length ? (
          step === "done" ? (
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={() => router.push("/posts")}>See your posts</Button>
              <span className="text-sm text-muted">
                {done} of {Object.keys(results).length} imported.
              </span>
            </div>
          ) : (
            <Button onClick={importPicked} disabled={step !== "idle" || !picked.size} className="w-full sm:w-auto">
              {step === "importing" ? `Importing… ${done}/${Object.keys(results).length}` : `Gate ${picked.size} post${picked.size === 1 ? "" : "s"} at $${(price / 100).toFixed(2)} per read`}
            </Button>
          )
        ) : null}
      </div>
    </Container>
  );
}
