"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Container, ErrorLine, SignedOut, StatusPill } from "@/components/shell";
import { useApi, useMe, useOwnerChannel } from "@/lib/client";
import { fmtUsd } from "@/lib/money";
import { PageLoader } from "@/components/page-loader";
import { useAccount } from "@/lib/pollar/useAccount";

type Row = { id: string; slug: string; title: string; format: string; price_cents: number; status: string; payments: { provider: string; state: string }[] };

export default function ProductsView() {
  const { isAuthenticated } = useAccount();
  const { call } = useApi();
  const { me } = useMe();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => call<{ products: Row[] }>("/api/products").then((r) => setRows(r.products), (e) => setError(e.message)), [call]);
  useEffect(() => {
    if (isAuthenticated) load();
  }, [isAuthenticated, load]);
  const onEvent = useCallback((e: string) => e === "sale" && load(), [load]);
  useOwnerChannel(me?.profile.realtime_key, onEvent);

  if (!isAuthenticated) return <SignedOut what="see your products" />;
  return (
    <Container>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">Products</h1>
          <p className="mt-1 text-sm text-muted">Skills you’ve packaged from your past work. People and AI agents can buy them.</p>
        </div>
        <Link href="/products/new" className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-surface hover:bg-ink/85">
          New product
        </Link>
      </div>
      <div className="mt-6">
        <ErrorLine>{error}</ErrorLine>
        {rows === null && !error ? <PageLoader /> : null}
        {rows && rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
            <p className="text-[15px]">No products yet.</p>
            <Link href="/products/new" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-surface">
              Turn a skill into a product by voice
            </Link>
          </div>
        ) : null}
        <ul className="flex flex-col gap-2">
          {(rows ?? []).map((r) => {
            const sales = r.payments.filter((p) => p.state === "confirmed");
            return (
              <li key={r.id}>
                <Link href={`/products/${r.id}`} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3.5 hover:border-ink/30">
                  <div className="min-w-0">
                    <div className="truncate text-[15px] font-medium">{r.title || "Untitled"}</div>
                    <div className="num mt-0.5 text-[11px] text-muted">
                      {r.format} · {sales.length} sale{sales.length === 1 ? "" : "s"}
                      {sales.some((s) => s.provider === "x402") ? ` · ${sales.filter((s) => s.provider === "x402").length} by agents` : ""}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="num text-[15px]">{fmtUsd(r.price_cents)}</span>
                    <StatusPill status={r.status} />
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
