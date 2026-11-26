"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Md } from "@/components/md";
import { PageLoader } from "@/components/page-loader";
import { Button, Container, ErrorLine, hostOf, Panel, SignedOut, StatusPill } from "@/components/shell";
import { useApi, useMe, useOwnerChannel } from "@/lib/client";
import { EXPLORER } from "@/lib/config";
import { fmtUsd } from "@/lib/money";
import { useAccount } from "@/lib/pollar/useAccount";

type Section = { heading: string; body_md: string; sources: string[] };
type Detail = {
  post: { id: string; slug: string; title: string; summary: string | null; price_cents: number; status: string; sections: Section[] };
  sales: { provider: string; amount_base: number; payer: string | null; state: string; confirmed_at: string; provider_ref: string }[];
  words: number;
};

/** One gated post: price, teaser, paywall on/off, links for people and agents, and who paid. */
export default function PostView() {
  const { id } = useParams<{ id: string }>();
  const { isAuthenticated } = useAccount();
  const { call } = useApi();
  const { me } = useMe();
  const [d, setD] = useState<Detail | null>(null);
  const [title, setTitle] = useState("");
  const [teaser, setTeaser] = useState("");
  const [price, setPrice] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showFull, setShowFull] = useState(false);
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  const apply = (r: Detail) => {
    setD(r);
    setTitle(r.post.title);
    setTeaser(r.post.summary ?? "");
    setPrice((r.post.price_cents / 100).toFixed(2));
    setDirty(false);
  };
  const load = useCallback(() => call<Detail>(`/api/products/${id}`).then(apply, (e) => setError(e.message)), [call, id]);
  useEffect(() => {
    if (isAuthenticated) load();
  }, [isAuthenticated, load]);
  const onEvent = useCallback((e: string, p: Record<string, unknown>) => e === "sale" && p.product_id === id && load(), [id, load]);
  useOwnerChannel(me?.profile.realtime_key, onEvent);

  async function run(name: string, f: () => Promise<Detail>) {
    setBusy(name);
    setError(null);
    try {
      apply(await f());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  if (!isAuthenticated) return <SignedOut what="see this post" />;
  if (!d)
    return (
      <Container narrow>
        <ErrorLine>{error}</ErrorLine>
        {!error ? <PageLoader /> : null}
      </Container>
    );

  const p = d.post;
  const gated = p.status === "listed";
  const sales = d.sales.filter((s) => s.state === "confirmed");
  const earned = sales.reduce((a, s) => a + Math.round(s.amount_base / 10_000), 0);
  const original = p.sections[0]?.sources[0];

  return (
    <Container narrow>
      <Link href="/posts" className="text-xs text-muted hover:text-ink">
        ← Your posts
      </Link>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <StatusPill status={gated ? "gated" : p.status} />
        <span className="text-[12px] text-muted">
          {d.words.toLocaleString()} words · {sales.length} paid read{sales.length === 1 ? "" : "s"} · {fmtUsd(earned)} earned
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-4">
        <Panel title="Post">
          <div className="grid gap-3">
            <label className="block">
              <span className="text-xs text-muted">Title</span>
              <input value={title} onChange={(e) => (setTitle(e.target.value), setDirty(true))} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-paper/40 px-3 text-[15px]" />
            </label>
            <label className="block">
              <span className="text-xs text-muted">Free teaser (everyone sees this)</span>
              <textarea value={teaser} onChange={(e) => (setTeaser(e.target.value), setDirty(true))} rows={5} className="mt-1 w-full rounded-xl border border-line bg-paper/40 p-3 text-sm" />
            </label>
            <label className="block">
              <span className="text-xs text-muted">Price per read, in US dollars (paid in USDC)</span>
              <input inputMode="decimal" value={price} onChange={(e) => (setPrice(e.target.value), setDirty(true))} className="num mt-1 min-h-11 w-full rounded-xl border border-line bg-paper/40 px-3" />
            </label>
            {original ? (
              <a href={original} target="_blank" rel="noreferrer" className="mono truncate text-[12px] text-muted underline underline-offset-2">
                Original: {hostOf(original)} ↗
              </a>
            ) : null}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {dirty ? (
              <Button disabled={!!busy} onClick={() => run("save", () => call<Detail>(`/api/products/${id}`, { title, summary: teaser, price_cents: Math.round(Number(price) * 100) }, "PATCH"))}>
                {busy === "save" ? "Saving…" : "Save"}
              </Button>
            ) : null}
            <Button kind={gated ? "ghost" : "primary"} disabled={!!busy} onClick={() => run("gate", () => call<Detail>(`/api/products/${id}/list`, { listed: !gated }))}>
              {busy === "gate" ? "…" : gated ? "Turn paywall off" : "Turn paywall on"}
            </Button>
          </div>
        </Panel>

        <ErrorLine>{error}</ErrorLine>

        {gated ? (
          <Panel title="Where it’s paid for">
            <p className="text-sm">People unlock it here:</p>
            <a href={`/p/${p.slug}`} target="_blank" rel="noreferrer" className="mono mt-1 block break-all text-xs underline underline-offset-4">
              {origin}/p/{p.slug}
            </a>
            <p className="mt-3 text-sm">AI agents pay per read here (HTTP 402, x402), and find it in /llms.txt and /api/catalog:</p>
            <p className="mono mt-1 break-all text-xs">{origin}/api/p/{p.slug}/buy</p>
          </Panel>
        ) : null}

        <Panel title={`Paid reads (${sales.length})`}>
          {!sales.length ? <p className="text-sm text-muted">No paid reads yet.</p> : null}
          <ul className="flex flex-col">
            {sales.map((s) => (
              <li key={s.provider_ref} className="flex items-center justify-between gap-3 border-b border-dashed border-line py-2.5 text-[13px] last:border-0">
                <span>
                  <span className="font-medium">{s.provider === "x402" ? "An AI agent" : "A reader"}</span>
                  <span className="text-muted"> · {new Date(s.confirmed_at).toLocaleString()}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="num font-medium">{fmtUsd(Math.round(s.amount_base / 10_000))}</span>
                  <a href={EXPLORER(s.provider_ref)} target="_blank" rel="noreferrer" className="text-[11px] text-muted underline">
                    tx ↗
                  </a>
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Full post (what buyers get)" right={<button className="min-h-11 text-xs text-muted underline" onClick={() => setShowFull(!showFull)}>{showFull ? "Hide" : "Show"}</button>}>
          {showFull ? <Md text={p.sections[0]?.body_md ?? ""} /> : <p className="text-sm text-muted">{d.words.toLocaleString()} words, kept behind the paywall.</p>}
        </Panel>
      </div>
    </Container>
  );
}
