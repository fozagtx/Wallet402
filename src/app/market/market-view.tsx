"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { UsdcOnSolana } from "@/components/brand-logos";
import { PageLoader } from "@/components/page-loader";
import { Container, ErrorLine, hostOf } from "@/components/shell";
import { publicApi } from "@/lib/client";
import { fmtUsd } from "@/lib/money";

type Item = {
  slug: string;
  title: string;
  summary: string | null;
  format: string;
  price_cents: number;
  seller: string;
  sections: string[];
  sources: string[];
};

/** Everything listed for sale. People open a product to buy; agents use /api/catalog. */
export default function MarketView() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    publicApi<{ products: Item[] }>("/api/catalog").then((r) => setItems(r.products), (e) => setError(e.message));
  }, []);

  return (
    <Container>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[clamp(30px,4vw,44px)] font-semibold leading-[1.02] tracking-[-0.04em]">Market</h1>
          <p className="mt-2 max-w-lg text-[15px] text-ink/70">Guides, checklists and templates built from people’s real work.</p>
        </div>
        <UsdcOnSolana size={16} className="text-[13px] text-ink/70" />
      </div>

      <div className="mt-8">
        <ErrorLine>{error}</ErrorLine>
        {items === null && !error ? <PageLoader /> : null}
        {items && items.length === 0 ? (
          <div className="surface p-10 text-center">
            <p className="text-[15px]">Nothing for sale yet.</p>
            <Link href="/products/new" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-surface">
              Be the first to sell
            </Link>
          </div>
        ) : null}
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(items ?? []).map((p) => (
            <li key={p.slug}>
              <Link href={`/p/${p.slug}`} className="surface flex h-full flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-[12px] font-medium capitalize text-muted">{p.format.replace("-", " ")}</span>
                  <span className="num text-[16px] font-semibold">{fmtUsd(p.price_cents)}</span>
                </div>
                <h2 className="mt-2 text-[18px] font-semibold leading-snug tracking-[-0.02em]">{p.title}</h2>
                {p.summary ? <p className="mt-1.5 line-clamp-2 text-[14px] text-ink/70">{p.summary}</p> : null}
                <div className="mt-auto pt-4">
                  <div className="text-[12px] text-muted">
                    {p.sections.length} section{p.sections.length === 1 ? "" : "s"} · by {p.seller}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {p.sources.slice(0, 2).map((u) => (
                      <span key={u} className="max-w-full truncate rounded-full bg-sunk px-2 py-0.5 text-[11px] text-muted">
                        from {hostOf(u)}
                      </span>
                    ))}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Container>
  );
}
