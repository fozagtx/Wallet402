"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { UsdcOnSolana } from "@/components/brand-logos";
import { PageLoader } from "@/components/page-loader";
import { PostCard } from "@/components/post-card";
import { Container, ErrorLine, hostOf } from "@/components/shell";
import { publicApi } from "@/lib/client";
import { fmtUsd } from "@/lib/money";
import EXAMPLES from "@/lib/substack-examples.json";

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
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {(items ?? []).map((p) => (
            <li key={p.slug}>
              <PostCard
                href={`/p/${p.slug}`}
                source={p.original ? hostOf(p.original).split("/")[0] : p.author}
                badge={`${fmtUsd(p.price_cents)} per read`}
                title={p.title}
                text={p.teaser}
                footer={
                  <>
                    <span>by {p.author}</span>
                    <span>{p.words.toLocaleString()} words</span>
                  </>
                }
              />
            </li>
          ))}
        </ul>
      </div>

      {/* Real posts by other writers, shown only as examples: no price, nothing for sale, links to the original. */}
      <section className="mt-16">
        <h2 className="text-[20px] font-semibold tracking-[-0.02em]">Examples from Substack</h2>
        <p className="mt-1 max-w-xl text-[14px] text-muted">The kind of writing Pennyread is for. These writers aren’t on Pennyread and nothing here is for sale; each one opens on Substack.</p>
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {EXAMPLES.map((x) => (
            <li key={x.url}>
              <PostCard
                href={x.url}
                external
                image={x.image}
                source={x.publication}
                badge="Example"
                title={x.title}
                text={x.description}
                footer={
                  <>
                    <span>by {x.author}</span>
                    <span>Read on Substack ↗</span>
                  </>
                }
              />
            </li>
          ))}
        </ul>
      </section>
    </Container>
  );
}
