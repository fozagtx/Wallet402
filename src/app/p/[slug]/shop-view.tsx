"use client";

import { PageLoader } from "@/components/page-loader";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Md } from "@/components/md";
import { Button, Container, ErrorLine, hostOf, Panel } from "@/components/shell";
import { publicApi } from "@/lib/client";
import { fmtUsdc } from "@/lib/money";
import { usePay } from "@/lib/usePay";

type Preview = {
  slug: string;
  title: string;
  summary: string | null;
  format: string;
  price_cents: number;
  seller: string;
  payout_wallet: string | null;
  sections: string[];
  sources: string[];
  x402: string;
};
type Bought = { title: string; summary: string | null; sections: { heading: string; body_md: string; sources: string[] }[]; receipt: string };

const KEY = (slug: string) => `talktuapay.receipt.${slug}`;

export default function ShopView() {
  const { slug } = useParams<{ slug: string }>();
  const [p, setP] = useState<Preview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [restored, setRestored] = useState<Bought | null>(null);
  const [manual, setManual] = useState("");
  const pay = usePay<Bought>(`/api/p/${slug}/confirm`);

  useEffect(() => {
    publicApi<Preview>(`/api/p/${slug}`).then(setP, (e) => setLoadError(e.message));
    const r = localStorage.getItem(KEY(slug));
    if (r) publicApi<Bought>(`/api/p/${slug}/content?receipt=${encodeURIComponent(r)}`).then(setRestored, () => localStorage.removeItem(KEY(slug)));
  }, [slug]);
  useEffect(() => {
    if (pay.result) localStorage.setItem(KEY(slug), pay.result.receipt);
  }, [pay.result, slug]);
  const bought = pay.result ?? restored;

  if (loadError)
    return (
      <Container narrow>
        <p className="mt-16 text-center text-sm text-muted">{loadError}</p>
      </Container>
    );
  if (!p)
    return (
      <Container narrow>
        <PageLoader />
      </Container>
    );

  if (bought)
    return (
      <Container narrow>
        <p className="num text-[11px] text-ok">Purchased · saved in this browser</p>
        <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-tight">{bought.title}</h1>
        {bought.summary ? <p className="mt-2 text-[15px] text-muted">{bought.summary}</p> : null}
        <div className="mt-6 flex flex-col gap-4">
          {bought.sections.map((s, i) => (
            <Panel key={i} title={`${i + 1}`}>
              <h2 className="text-lg font-semibold">{s.heading}</h2>
              <Md text={s.body_md} />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {s.sources.map((u) => (
                  <a key={u} href={u} target="_blank" rel="noreferrer" className="num rounded-full bg-sunk px-2.5 py-1 text-[10px] text-muted hover:text-ink">
                    from {hostOf(u)}
                  </a>
                ))}
              </div>
            </Panel>
          ))}
        </div>
      </Container>
    );

  return (
    <Container narrow>
      <p className="num text-[11px] uppercase tracking-wider text-muted">
        {p.format} by {p.seller}
      </p>
      <h1 className="mt-1 text-[30px] font-semibold leading-tight tracking-tight">{p.title}</h1>
      {p.summary ? <p className="mt-2 text-[15px] text-muted">{p.summary}</p> : null}
      <div className="mt-6 flex flex-col gap-4">
        <Panel title="What's inside">
          <ol className="list-decimal pl-5 text-[15px]">
            {p.sections.map((h, i) => (
              <li key={i} className="py-1">
                {h}
              </li>
            ))}
          </ol>
        </Panel>
        <Panel title="Built from this real work">
          <ul className="flex flex-col gap-1.5">
            {p.sources.map((u) => (
              <li key={u}>
                <a href={u} target="_blank" rel="noreferrer" className="num text-xs underline underline-offset-2">
                  {hostOf(u)} ↗
                </a>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Buy">
          <Button className="w-full" disabled={!p.payout_wallet || pay.state === "paying" || pay.state === "confirming"} onClick={() => pay.pay(p.payout_wallet!, p.price_cents)}>
            {pay.state === "paying" ? "Approve in your wallet…" : pay.state === "confirming" ? "Checking the payment on Solana…" : pay.signedIn ? `Buy for ${fmtUsdc(p.price_cents)}` : "Sign in to buy with USDC"}
          </Button>
          <p className="mt-2 text-center text-[11px] text-muted">Paid in USDC on Solana.</p>
          <div className="mt-3">
            <ErrorLine>{pay.error}</ErrorLine>
          </div>
          <details className="mt-4 text-xs text-muted">
            <summary className="min-h-11 cursor-pointer py-3">Paid from another wallet, or buying as an agent?</summary>
            <p>
              Send exactly {fmtUsdc(p.price_cents)} to <span className="mono break-all text-ink">{p.payout_wallet}</span> and paste the signature.
            </p>
            <div className="mt-2 flex gap-2">
              <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Transaction signature" className="mono min-h-11 flex-1 rounded-xl border border-line bg-paper/40 px-3 text-xs" />
              <Button kind="ghost" disabled={manual.trim().length < 60} onClick={() => pay.confirm(manual.trim())}>
                Check
              </Button>
            </div>
            <p className="mt-3">
              AI agents: <span className="mono break-all text-ink">GET {p.x402}</span> returns HTTP 402 with x402 payment requirements.
            </p>
          </details>
        </Panel>
      </div>
    </Container>
  );
}
