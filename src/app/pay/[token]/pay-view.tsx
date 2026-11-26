"use client";

import { PageLoader } from "@/components/page-loader";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Container, ErrorLine, hostOf, Panel } from "@/components/shell";
import { publicApi } from "@/lib/client";
import { EXPLORER } from "@/lib/config";
import { fmtUsd, fmtUsdc } from "@/lib/money";
import { usePay } from "@/lib/usePay";

type Pub = {
  number: string;
  status: "sent" | "paid";
  total_cents: number;
  due_date: string | null;
  work_title: string | null;
  work_url: string | null;
  client_name: string | null;
  freelancer: string;
  payout_wallet: string | null;
  paid_at: string | null;
  tx_ref: string | null;
  line_items: { description: string; quantity: number; unit_rate_cents: number; amount_cents: number }[];
};

export default function PayView() {
  const { token } = useParams<{ token: string }>();
  const [inv, setInv] = useState<Pub | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const p = usePay<{ state: string; tx_ref?: string }>("/api/payment-confirm", { token });

  const load = () => publicApi<Pub>(`/api/pay/${token}`).then(setInv, (e) => setLoadError(e.message));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
  useEffect(() => {
    if (p.state === "done") load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.state]);

  if (loadError)
    return (
      <Container narrow>
        <p className="mt-16 text-center text-sm text-muted">{loadError}</p>
      </Container>
    );
  if (!inv)
    return (
      <Container narrow>
        <PageLoader />
      </Container>
    );

  const paid = inv.status === "paid";
  const mismatch = p.result?.state === "mismatch";

  return (
    <Container narrow>
      <p className="num text-[11px] text-muted">Invoice {inv.number}</p>
      <h1 className="mt-1 text-[26px] font-semibold leading-tight tracking-tight">
        {inv.freelancer || "A freelancer"} is asking {inv.client_name ? `${inv.client_name} ` : ""}for {fmtUsd(inv.total_cents)}
      </h1>
      {inv.due_date ? <p className="mt-1 text-sm text-muted">Due {inv.due_date}</p> : null}

      <div className="mt-5 flex flex-col gap-4">
        <Panel title="What was delivered">
          {inv.work_url ? (
            <a href={inv.work_url} target="_blank" rel="noreferrer" className="block rounded-xl border border-line px-4 py-3 hover:border-ink/30">
              <span className="block text-[15px] font-medium">{inv.work_title || "Delivered work"}</span>
              <span className="num mt-0.5 block truncate text-[11px] text-muted">{hostOf(inv.work_url)} ↗</span>
            </a>
          ) : (
            <p className="text-sm text-muted">No delivery link on this invoice.</p>
          )}
        </Panel>

        <Panel title="Line items">
          <ul>
            {inv.line_items.map((l, i) => (
              <li key={i} className="flex items-baseline justify-between gap-3 border-b border-dashed border-line py-2.5 last:border-0">
                <span className="text-sm">
                  {l.description}
                  <span className="num ml-2 text-[11px] text-muted">
                    {Number(l.quantity)} × {fmtUsd(l.unit_rate_cents)}
                  </span>
                </span>
                <span className="num text-sm">{fmtUsd(l.amount_cents)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3">
            <span className="text-sm text-muted">Total</span>
            <span className="num text-lg">{fmtUsdc(inv.total_cents)}</span>
          </div>
        </Panel>

        {paid ? (
          <Panel title="Paid">
            <p className="text-sm text-ok">This invoice is paid. Thank you.</p>
            {inv.tx_ref ? (
              <a href={EXPLORER(inv.tx_ref)} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs underline underline-offset-4">
                View the payment on Solana Explorer ↗
              </a>
            ) : null}
          </Panel>
        ) : (
          <Panel title="Pay">
            <Button className="w-full" disabled={!inv.payout_wallet || p.state === "paying" || p.state === "confirming"} onClick={() => p.pay(inv.payout_wallet!, inv.total_cents)}>
              {p.state === "paying" ? "Approve in your wallet…" : p.state === "confirming" ? "Checking the payment on Solana…" : p.signedIn ? `Pay ${fmtUsdc(inv.total_cents)}` : "Sign in to pay with USDC"}
            </Button>
            <p className="mt-2 text-center text-[11px] text-muted">Paid in USDC on Solana.</p>
            {mismatch ? <p className="mt-3 text-sm text-alert">That payment was for a different amount, so the invoice is still unpaid. Contact the freelancer.</p> : null}
            <div className="mt-3">
              <ErrorLine>{p.error}</ErrorLine>
            </div>
            {p.signature ? <p className="num mt-2 break-all text-[11px] text-muted">Transaction: {p.signature}</p> : null}
            <details className="mt-4 text-xs text-muted">
              <summary className="min-h-11 cursor-pointer py-3">Already paid from another wallet?</summary>
              <p>
                Send exactly {fmtUsdc(inv.total_cents)} to <span className="mono break-all text-ink">{inv.payout_wallet}</span>, then paste the transaction signature.
              </p>
              <div className="mt-2 flex gap-2">
                <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Transaction signature" className="mono min-h-11 flex-1 rounded-xl border border-line bg-paper/40 px-3 text-xs" />
                <Button kind="ghost" disabled={manual.trim().length < 60} onClick={() => p.confirm(manual.trim())}>
                  Check
                </Button>
              </div>
              <p className="mt-3">
                AI agents: this invoice accepts x402 at <span className="mono break-all text-ink">/api/pay/{token}/x402</span>.
              </p>
            </details>
          </Panel>
        )}
      </div>
    </Container>
  );
}
