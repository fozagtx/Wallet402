"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageLoader } from "@/components/page-loader";
import { Container, ErrorLine, SignedOut, StatusPill } from "@/components/shell";
import { useApi, useMe, useOwnerChannel } from "@/lib/client";
import { fmtUsd } from "@/lib/money";
import { useAccount } from "@/lib/pollar/useAccount";

type Sale = { provider: string; state: string; amount_base: number; confirmed_at: string };
type Row = { id: string; slug: string; title: string; price_cents: number; status: string; payments: Sale[] };

const cents = (base: number) => Math.round(base / 10_000);

/** The writer's home: what AI agents and people paid to read, live, and every gated post. */
export default function PostsView() {
  const { isAuthenticated } = useAccount();
  const { call } = useApi();
  const { me } = useMe();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const load = useCallback(() => call<{ posts: Row[] }>("/api/products").then((r) => setRows(r.posts), (e) => setError(e.message)), [call]);
  useEffect(() => {
    if (isAuthenticated) load();
  }, [isAuthenticated, load]);
  const onEvent = useCallback(
    (e: string, p: Record<string, unknown>) => {
      if (e !== "sale") return;
      setFlash(`${p.provider === "x402" ? "An AI agent" : "A reader"} just paid ${fmtUsd(Number(p.amount_cents ?? 0))} to read “${String(p.title ?? "a post")}”.`);
      load();
    },
    [load],
  );
  const live = useOwnerChannel(me?.profile.realtime_key, onEvent);

  const totals = useMemo(() => {
    const sales = (rows ?? []).flatMap((r) => r.payments.filter((s) => s.state === "confirmed"));
    const agent = sales.filter((s) => s.provider === "x402");
    const human = sales.filter((s) => s.provider !== "x402");
    const sum = (xs: Sale[]) => xs.reduce((a, s) => a + cents(s.amount_base), 0);
    return { all: sum(sales), agent: sum(agent), human: sum(human), reads: sales.length, agentReads: agent.length };
  }, [rows]);

  if (!isAuthenticated) return <SignedOut what="see your earnings" />;

  return (
    <Container>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">Your posts</h1>
          <p className="mt-1 flex items-center gap-1.5 text-[13px] text-muted">
            <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-ok" : "bg-muted/50"}`} />
            {live ? "Live: paid reads show up here as they land" : "Connecting to live updates…"}
          </p>
        </div>
        <Link href="/posts/import" className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-surface hover:bg-ink/85">
          Import posts
        </Link>
      </div>

      {flash ? (
        <div role="status" className="mt-5 rounded-xl border border-ok/30 bg-ok/5 px-4 py-3 text-sm text-ok">
          {flash}
        </div>
      ) : null}

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Stat label="Earned" value={fmtUsd(totals.all)} note={`${totals.reads} paid read${totals.reads === 1 ? "" : "s"}`} />
        <Stat label="From AI agents" value={fmtUsd(totals.agent)} note={`${totals.agentReads} read${totals.agentReads === 1 ? "" : "s"} over x402`} />
        <Stat label="From people" value={fmtUsd(totals.human)} note="paid with a link" />
      </div>

      {me && !me.profile.payout_wallet ? (
        <p className="mt-4 rounded-xl border border-alert/30 bg-alert/5 px-4 py-3 text-sm text-alert">No payout wallet yet, so new posts are saved as drafts. Sign out and back in to create one.</p>
      ) : null}

      <div className="mt-8">
        <ErrorLine>{error}</ErrorLine>
        {rows === null && !error ? <PageLoader /> : null}
        {rows && rows.length === 0 ? (
          <div className="surface p-10 text-center">
            <p className="text-[15px]">No posts yet.</p>
            <p className="mt-1 text-sm text-muted">Paste your blog or newsletter link and pick the posts AI should pay to read.</p>
            <Link href="/posts/import" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-surface">
              Import your posts
            </Link>
          </div>
        ) : null}
        <ul className="flex flex-col gap-2">
          {(rows ?? []).map((r) => {
            const paid = r.payments.filter((s) => s.state === "confirmed");
            const earned = paid.reduce((a, s) => a + cents(s.amount_base), 0);
            return (
              <li key={r.id}>
                <Link href={`/posts/${r.id}`} className="surface flex items-center justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0">
                    <div className="truncate text-[15px] font-medium">{r.title}</div>
                    <div className="mt-0.5 text-[12px] text-muted">
                      {fmtUsd(r.price_cents)} per read · {paid.length} paid read{paid.length === 1 ? "" : "s"}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="num text-[15px] font-medium">{fmtUsd(earned)}</span>
                    <StatusPill status={r.status === "listed" ? "gated" : r.status} />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </Container>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="surface p-5">
      <div className="text-[13px] text-muted">{label}</div>
      <div className="num mt-1 text-[28px] font-semibold tracking-tight">{value}</div>
      <div className="mt-0.5 text-[12px] text-muted">{note}</div>
    </div>
  );
}
