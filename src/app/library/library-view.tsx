"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { UsdcOnSolana } from "@/components/brand-logos";
import { PageLoader } from "@/components/page-loader";
import { Container, ErrorLine, hostOf } from "@/components/shell";
import { publicApi } from "@/lib/client";
import { fmtUsd } from "@/lib/money";

type Item = { slug: string; title: string; teaser: string | null; words: number; price_cents: number; author: string; original: string | null };

/** Every gated post. People open one to read; agents use /llms.txt or /api/catalog. */
export default function LibraryView() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    publicApi<{ posts: Item[] }>("/api/catalog").then((r) => setItems(r.posts), (e) => setError(e.message));
  }, []);

  return (
    <Container>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[clamp(30px,4vw,44px)] font-semibold leading-[1.02] tracking-[-0.04em]">Library</h1>
          <p className="mt-2 max-w-lg text-[15px] text-ink/70">Posts by independent writers. Read the start free, pay per read for the rest. AI agents pay the same way.</p>
        </div>
        <UsdcOnSolana size={16} className="text-[13px] text-ink/70" />
      </div>

      <div className="mt-8">
        <ErrorLine>{error}</ErrorLine>
        {items === null && !error ? <PageLoader /> : null}
        {items && items.length === 0 ? (
          <div className="surface p-10 text-center">
            <p className="text-[15px]">No posts yet.</p>
            <Link href="/posts/import" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-surface">
              Gate your first post
            </Link>
          </div>
        ) : null}
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(items ?? []).map((p) => (
            <li key={p.slug}>
              <Link href={`/p/${p.slug}`} className="surface flex h-full flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-[12px] text-muted">{p.original ? hostOf(p.original).split("/")[0] : p.author}</span>
                  <span className="num shrink-0 text-[14px] font-semibold">{fmtUsd(p.price_cents)}/read</span>
                </div>
                <h2 className="mt-2 text-[18px] font-semibold leading-snug tracking-[-0.02em]">{p.title}</h2>
                {p.teaser ? <p className="mt-1.5 line-clamp-3 text-[14px] text-ink/70">{p.teaser}</p> : null}
                <div className="mt-auto pt-4 text-[12px] text-muted">
                  {p.words.toLocaleString()} words · by {p.author}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Container>
  );
}
