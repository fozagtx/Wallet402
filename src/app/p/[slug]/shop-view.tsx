"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { UsdcOnSolana } from "@/components/brand-logos";
import { Md } from "@/components/md";
import { PageLoader } from "@/components/page-loader";
import { Button, Container, ErrorLine, hostOf } from "@/components/shell";
import { publicApi } from "@/lib/client";
import { fmtUsdc } from "@/lib/money";
import { usePay } from "@/lib/usePay";

type Preview = {
  slug: string;
  title: string;
  teaser: string | null;
  words: number;
  price_cents: number;
  author: string;
  original: string | null;
  payout_wallet: string | null;
  x402: string;
};
type Unlocked = { title: string; markdown: string; original: string | null; receipt: string };

const KEY = (slug: string) => `talktuapay.receipt.${slug}`;

/** The public page of a gated post: free teaser, then pay per read to unlock the rest. */
export default function ReaderView() {
  const { slug } = useParams<{ slug: string }>();
  const [p, setP] = useState<Preview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [restored, setRestored] = useState<Unlocked | null>(null);
  const [manual, setManual] = useState("");
  const pay = usePay<Unlocked>(`/api/p/${slug}/confirm`);

  useEffect(() => {
    publicApi<Preview>(`/api/p/${slug}`).then(setP, (e) => setLoadError(e.message));
    const r = localStorage.getItem(KEY(slug));
    if (r) publicApi<Unlocked>(`/api/p/${slug}/content?receipt=${encodeURIComponent(r)}`).then(setRestored, () => localStorage.removeItem(KEY(slug)));
  }, [slug]);
  useEffect(() => {
    if (pay.result) localStorage.setItem(KEY(slug), pay.result.receipt);
  }, [pay.result, slug]);
  const unlocked = pay.result ?? restored;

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

  return (
    <Container narrow>
      <article className="mt-4">
        <p className="text-[13px] text-muted">
          by {p.author}
          {p.original ? (
            <>
              {" "}
              · originally on{" "}
              <a href={p.original} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                {hostOf(p.original).split("/")[0]}
              </a>
            </>
          ) : null}
        </p>
        <h1 className="mt-2 text-balance text-[clamp(28px,4.4vw,42px)] font-semibold leading-[1.05] tracking-[-0.035em]">{p.title}</h1>

        {unlocked ? (
          <div className="mt-6">
            <p className="mb-4 text-[12px] text-ok">Unlocked · saved in this browser</p>
            <Md text={unlocked.markdown} />
          </div>
        ) : (
          <>
            <div className="relative mt-6">
              <Md text={p.teaser ?? ""} />
              <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-paper to-transparent" />
            </div>

            <div className="surface mt-6 p-6">
              <p className="text-[15px] font-medium">Keep reading: {p.words.toLocaleString()} words</p>
              <p className="mt-1 text-sm text-muted">One payment unlocks the full post. It goes straight to the writer.</p>
              <Button className="mt-4 w-full" disabled={!p.payout_wallet || pay.state === "paying" || pay.state === "confirming"} onClick={() => pay.pay(p.payout_wallet!, p.price_cents)}>
                {pay.state === "paying"
                  ? "Approve in your wallet…"
                  : pay.state === "confirming"
                    ? "Checking the payment on Solana…"
                    : pay.signedIn
                      ? `Unlock for ${fmtUsdc(p.price_cents)}`
                      : `Sign in to unlock for ${fmtUsdc(p.price_cents)}`}
              </Button>
              <div className="mt-3 flex justify-center">
                <UsdcOnSolana size={14} className="text-[12px] text-muted" />
              </div>
              <div className="mt-3">
                <ErrorLine>{pay.error}</ErrorLine>
              </div>
              <details className="mt-4 text-xs text-muted">
                <summary className="min-h-11 cursor-pointer py-3">AI agent, or paid from another wallet?</summary>
                <p>
                  Agents: <span className="mono break-all text-ink">GET {p.x402}</span> answers HTTP 402 with x402 payment details. Pay, then repeat the request with the PAYMENT-SIGNATURE header.
                </p>
                <p className="mt-3">
                  Or send exactly {fmtUsdc(p.price_cents)} (devnet) to <span className="mono break-all text-ink">{p.payout_wallet}</span> and paste the signature:
                </p>
                <div className="mt-2 flex gap-2">
                  <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Transaction signature" className="mono min-h-11 flex-1 rounded-xl border border-line bg-paper/40 px-3 text-xs" />
                  <Button kind="ghost" disabled={manual.trim().length < 60} onClick={() => pay.confirm(manual.trim())}>
                    Check
                  </Button>
                </div>
              </details>
            </div>
          </>
        )}
      </article>
    </Container>
  );
}
