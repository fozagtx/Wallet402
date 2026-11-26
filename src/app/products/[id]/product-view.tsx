"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Md } from "@/components/md";
import { RecordButton } from "@/components/record-button";
import { Button, Container, ErrorLine, hostOf, Panel, SignedOut, StatusPill } from "@/components/shell";
import { useApi, useMe, useOwnerChannel } from "@/lib/client";
import { fmtUsd } from "@/lib/money";
import { PageLoader } from "@/components/page-loader";
import { useAccount } from "@/lib/pollar/useAccount";
import { useVoice } from "@/lib/voice/useVoice";

type Section = { heading: string; body_md: string; sources: string[] };
type Detail = {
  product: { id: string; slug: string; title: string; summary: string | null; format: string; price_cents: number; status: string; sections: Section[]; warnings: string[]; brief_transcript: string | null };
  sources: { id: string; source_url: string | null; state: string; error: string | null }[];
  sales: { provider: string; amount_base: number; state: string; confirmed_at: string }[];
};

export default function ProductView() {
  const { id } = useParams<{ id: string }>();
  const { isAuthenticated } = useAccount();
  const { call, authedFetch } = useApi();
  const { me } = useMe();
  const voice = useVoice(authedFetch);
  const [d, setD] = useState<Detail | null>(null);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [price, setPrice] = useState("");
  const [sections, setSections] = useState<Section[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [heard, setHeard] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  const apply = (r: Detail) => {
    setD(r);
    setTitle(r.product.title);
    setSummary(r.product.summary ?? "");
    setPrice((r.product.price_cents / 100).toFixed(2));
    setSections(r.product.sections);
    setDirty(false);
  };
  const load = useCallback(() => call<Detail>(`/api/products/${id}`).then(apply, (e) => setError(e.message)), [call, id]);
  useEffect(() => {
    if (isAuthenticated) load();
  }, [isAuthenticated, load]);
  const onEvent = useCallback((e: string, p: Record<string, unknown>) => e === "sale" && p.product_id === id && load(), [id, load]);
  useOwnerChannel(me?.profile.realtime_key, onEvent);

  const touch = () => {
    setDirty(true);
    setHeard(false);
  };

  async function run<T>(name: string, f: () => Promise<T>) {
    setBusy(name);
    setError(null);
    try {
      return await f();
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setBusy(null);
    }
  }

  const save = () =>
    dirty
      ? run("save", async () => {
          const r = await call<Detail>(`/api/products/${id}`, { title, summary, price_cents: Math.round(Number(price) * 100), sections }, "PATCH");
          apply(r);
          return r;
        })
      : Promise.resolve(d);

  async function readBack() {
    if (!(await save())) return;
    await run("read", () => voice.readBack({ kind: "product", id }));
    setHeard(true);
  }

  const list = (listed: boolean) => run("list", async () => apply(await call<Detail>(`/api/products/${id}/list`, { listed })));
  const rebuild = () => run("build", async () => apply(await call<Detail>(`/api/products/${id}/build`, {})));

  const onSpoken = useCallback(
    (text: string) => {
      if (/\b(confirm|confirmed|yes|list it)\b/i.test(text)) list(true);
      else if (/\bedit\b/i.test(text)) setHeard(false);
      else setError(`Heard “${text}”. Say confirm, or tap Edit.`);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id],
  );

  if (!isAuthenticated) return <SignedOut what="see this product" />;
  if (!d)
    return (
      <Container narrow>
        <ErrorLine>{error}</ErrorLine>
        {!error ? <PageLoader /> : null}
      </Container>
    );

  const p = d.product;
  const listed = p.status === "listed";
  const sales = d.sales.filter((s) => s.state === "confirmed");

  return (
    <Container narrow>
      <Link href="/products" className="text-xs text-muted hover:text-ink">← Products</Link>
      <div className="mt-1 flex items-center gap-3">
        <StatusPill status={p.status} />
        <span className="num text-[11px] text-muted">
          {p.format} · {sales.length} sale{sales.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-4">
        <Panel title="Listing">
          <div className="grid gap-3">
            <label className="block">
              <span className="text-xs text-muted">Title</span>
              <input value={title} readOnly={listed} onChange={(e) => (setTitle(e.target.value), touch())} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-paper/40 px-3 text-[15px]" />
            </label>
            <label className="block">
              <span className="text-xs text-muted">One line a buyer reads first</span>
              <textarea value={summary} readOnly={listed} onChange={(e) => (setSummary(e.target.value), touch())} rows={2} className="mt-1 w-full rounded-xl border border-line bg-paper/40 p-3 text-sm" />
            </label>
            <label className="block">
              <span className="text-xs text-muted">Price in US dollars, paid in USDC</span>
              <input inputMode="decimal" value={price} readOnly={listed} onChange={(e) => (setPrice(e.target.value), touch())} className={`num mt-1 min-h-11 w-full rounded-xl border bg-paper/40 px-3 ${Number(price) > 0 ? "border-line" : "border-alert/40"}`} />
            </label>
          </div>
        </Panel>

        {p.warnings.length ? (
          <div className="rounded-2xl border border-alert/30 bg-alert/5 p-4 text-sm">
            <p className="font-medium text-alert">Where the material was thin</p>
            <ul className="mt-2 list-disc pl-5 text-ink/80">
              {p.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <Panel title={`Sections (${sections.length})`} right={!listed ? <button className="min-h-11 text-xs text-muted underline" disabled={!!busy} onClick={rebuild}>{busy === "build" ? "Rebuilding…" : "Rebuild from sources"}</button> : null}>
          {!sections.length ? <p className="text-sm text-muted">Nothing built yet.</p> : null}
          <ol className="flex flex-col gap-4">
            {sections.map((s, i) => (
              <li key={i} className="rounded-xl border border-line p-4">
                {editing === i ? (
                  <div className="flex flex-col gap-2">
                    <input value={s.heading} onChange={(e) => (setSections(sections.map((x, j) => (j === i ? { ...x, heading: e.target.value } : x))), touch())} className="min-h-11 rounded-lg border border-line bg-paper/40 px-2 font-medium" />
                    <textarea value={s.body_md} onChange={(e) => (setSections(sections.map((x, j) => (j === i ? { ...x, body_md: e.target.value } : x))), touch())} rows={8} className="rounded-lg border border-line bg-paper/40 p-2 text-sm" />
                    <div className="flex gap-2">
                      <Button kind="ghost" onClick={() => setEditing(null)}>Done</Button>
                      <Button kind="danger" onClick={() => (setSections(sections.filter((_, j) => j !== i)), setEditing(null), touch())}>Remove section</Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-[16px] font-semibold">{s.heading}</h3>
                      {!listed ? <button className="min-h-11 shrink-0 text-xs text-muted underline" onClick={() => setEditing(i)}>Edit</button> : null}
                    </div>
                    <Md text={s.body_md} />
                  </>
                )}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {s.sources.map((u) => (
                    <a key={u} href={u} target="_blank" rel="noreferrer" className="num max-w-full truncate rounded-full bg-sunk px-2.5 py-1 text-[10px] text-muted hover:text-ink">
                      from {hostOf(u)}
                    </a>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel title="Pages it was built from">
          <ul className="flex flex-col gap-1.5">
            {d.sources.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 text-xs">
                <span className="num truncate">{s.source_url ? hostOf(s.source_url) : "pasted"}</span>
                <span className={`num shrink-0 text-[11px] ${s.state === "done" ? "text-ok" : s.state === "failed" ? "text-alert" : "text-muted"}`}>{s.state === "failed" ? s.error : s.state}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <ErrorLine>{error}</ErrorLine>

        {!listed ? (
          <Panel title="Hear it, then list it">
            {voice.lastSpoken && heard ? <p className="mb-4 text-[17px] font-medium tracking-tight leading-snug">“{voice.lastSpoken}”</p> : null}
            <div className="flex flex-wrap gap-2">
              {dirty ? <Button kind="ghost" disabled={!!busy} onClick={save}>{busy === "save" ? "Saving…" : "Save changes"}</Button> : null}
              <Button kind={heard ? "ghost" : "primary"} disabled={!!busy || voice.speaking || !sections.length} onClick={readBack}>
                {voice.speaking ? "Reading…" : heard ? "Read it again" : "Read back to me"}
              </Button>
              {heard ? (
                <>
                  <Button disabled={!!busy} onClick={() => list(true)}>{busy === "list" ? "Listing…" : `Confirm and list for ${fmtUsd(Math.round(Number(price) * 100))}`}</Button>
                  <Button kind="ghost" onClick={() => setHeard(false)}>Edit</Button>
                </>
              ) : null}
            </div>
            {heard ? (
              <div className="mt-5">
                <RecordButton onText={onSpoken} fetcher={authedFetch} label="Or tap and say “confirm”" />
              </div>
            ) : null}
          </Panel>
        ) : (
          <Panel title="Listed">
            <p className="text-sm">People buy it here:</p>
            <a href={`/p/${p.slug}`} target="_blank" rel="noreferrer" className="mono mt-1 block break-all text-xs underline underline-offset-4">
              {origin}/p/{p.slug}
            </a>
            <p className="mt-3 text-sm">AI agents buy it over x402 here, and find it in the catalog at /api/catalog:</p>
            <p className="mono mt-1 break-all text-xs">{origin}/api/p/{p.slug}/buy</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={() => navigator.clipboard.writeText(`${origin}/p/${p.slug}`)}>Copy link</Button>
              <Button kind="ghost" disabled={!!busy} onClick={() => list(false)}>Unlist</Button>
            </div>
            {sales.length ? (
              <ul className="mt-4 border-t border-line pt-3 text-xs text-muted">
                {sales.map((s, i) => (
                  <li key={i} className="py-1">
                    {new Date(s.confirmed_at).toLocaleString()} · {s.provider === "x402" ? "an AI agent" : "a person"} · {fmtUsd(s.amount_base / 10_000)}
                  </li>
                ))}
              </ul>
            ) : null}
          </Panel>
        )}
      </div>
    </Container>
  );
}
