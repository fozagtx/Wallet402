"use client";

import { useCallback, useEffect, useState } from "react";
import { usePollar } from "@pollar/react";
import { useDeskState } from "@/components/card-desk";
import { MoonPayLink } from "@/components/moonpay-link";
import { OnchainWallet } from "@/components/onchain";
import { ApprovalQueue } from "@/components/approval-queue";
import { CardPreview } from "@/components/card-preview";
import { CardWall } from "@/components/card-wall";
import { OrdersTable } from "@/components/orders-table";
import { Button, CopyButton, ErrorLine, Field, Panel, SignedOut } from "@/components/shell";
import { useApi, useInterval, useLive, useLoad, useMe, useOwnerEvents } from "@/lib/client";
import { ago, shortAddr } from "@/lib/format";
import { fmtUsd } from "@/lib/money";
import type { Order } from "@/lib/types";

type CardAccount = {
  providers: { id: string; name: string; cardLabel?: string; available: boolean; countries: string[]; fundingAssets: string[] }[];
  holder: { kycStatus: string; kycReason: string | null; verificationLink: string | null } | null;
  balance: { spendingPowerCents: number | null; creditLimitCents: number | null; balanceDueCents: number | null } | null;
  deposits: { network: string; chainId: number; address: string; tokens: { currency: string | null; tokenAddress: string }[] }[];
  cards: number;
};

/** Reads the operator's Pollar card account straight from the Pollar SDK, in this browser. */
function useCardAccount() {
  const pollar = usePollar();
  const [acct, setAcct] = useState<CardAccount | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const c = pollar.getClient();
    try {
      const providers = await c.getCardProviders();
      if (!providers.length) {
        setAcct({ providers: [], holder: null, balance: null, deposits: [], cards: 0 });
        return;
      }
      const holder = await c.getCardHolder().catch(() => null);
      const approved = holder?.kycStatus === "APPROVED";
      const [balance, deposits, cards] = approved
        ? await Promise.all([c.getCardBalance().catch(() => null), c.getCardDepositAddresses().catch(() => []), c.getCards().catch(() => [])])
        : [null, [], []];
      setAcct({ providers, holder, balance, deposits, cards: cards.length });
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [pollar]);
  useEffect(() => {
    if (pollar.isAuthenticated) void Promise.resolve().then(load);
  }, [pollar.isAuthenticated, load]);
  return { acct, error, reload: load, openCardModal: pollar.openCardModal };
}

export default function CardsView() {
  const { call, isAuthenticated } = useApi();
  const { me, setMe } = useMe();
  const orders = useLoad<{ orders: Order[] }>("/api/orders?limit=100");
  const live = useLive();
  const desk = useDeskState();
  const account = useCardAccount();
  useOwnerEvents((e) => e.event === "order" && orders.reload());
  useInterval(orders.reload, live ? 60_000 : 10_000);
  const [payTo, setPayTo] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  if (!isAuthenticated) return <SignedOut what="issue cards" />;

  const profile = me?.profile;
  const save = async (patch: Record<string, unknown>) => {
    setErr(null);
    try {
      const r = await call<{ profile: NonNullable<typeof profile> }>("/api/me", patch, "PATCH");
      if (me) setMe({ ...me, profile: r.profile });
      setPayTo(null);
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const a = account.acct;
  const solanaDeposit = a?.deposits.find((d) => /sol/i.test(d.network));
  const kyc = a?.holder?.kycStatus ?? (a?.providers.length ? "NOT_STARTED" : null);
  const all = orders.data?.orders ?? [];

  return (
    // One screen on desktop: your card and payout on the left; approvals and every card on the right,
    // where only the list scrolls.
    <div className="mx-auto flex w-full max-w-6xl flex-col px-4 pb-6 md:h-[calc(100dvh-24px)] md:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="bento-title text-[clamp(28px,3.2vw,38px)]">Cards</h1>
                  </div>
        {desk.state === "error" ? <span className="rounded-full bg-alert/10 px-3.5 py-2 text-[13px] text-alert">Last card failed: {desk.message}</span> : null}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:min-h-0 md:flex-1 md:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4 md:min-h-0 md:overflow-y-auto">
          {a && !a.providers.length ? (
            <section className="surface">
              <CardPreview compact onApply={() => account.openCardModal()} />
            </section>
          ) : all.some((o) => o.last4) ? (
            <Panel title="Latest cards">
              <CardWall orders={all} max={2} />
            </Panel>
          ) : null}
          {a && !a.providers.length ? null : (
          <Panel title="Card account" right={<button type="button" className="text-[13px] underline underline-offset-2" onClick={() => void account.reload()}>Refresh</button>}>
            {account.error ? <ErrorLine>Pollar didn&rsquo;t answer: {account.error}</ErrorLine> : null}
            {!a ? (
              account.error ? null : (
                <div className="h-24 animate-pulse rounded-[12px] bg-sunk" />
              )
            ) : !a.providers.length ? (
              <div className="text-[14px]">
                <p className="font-medium">Cards aren&rsquo;t enabled for this Pollar app.</p>
                <p className="mt-1 text-muted">Turn on Cards in the Pollar dashboard (Test mode), then refresh. Paid orders wait here until cards can be issued.</p>
              </div>
            ) : (
              <div className="text-[14px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{a.providers[0].cardLabel ?? a.providers[0].name}</span>
                  <span className={`num rounded-full px-2.5 py-0.5 text-[11px] uppercase tracking-wider ${kyc === "APPROVED" ? "bg-ok/10 text-ok" : "bg-sunk text-muted"}`}>
                    KYC {kyc?.toLowerCase().replace(/_/g, " ")}
                  </span>
                </div>
                {kyc === "APPROVED" ? (
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-[13px]">
                    <div className="rounded-[12px] bg-sunk/60 px-3 py-2">
                      <dt className="text-muted">Spending power</dt>
                      <dd className="num text-[18px] font-semibold">{fmtUsd(a.balance?.spendingPowerCents ?? null)}</dd>
                    </div>
                    <div className="rounded-[12px] bg-sunk/60 px-3 py-2">
                      <dt className="text-muted">Cards issued</dt>
                      <dd className="num text-[18px] font-semibold">{a.cards}</dd>
                    </div>
                  </dl>
                ) : (
                  <p className="mt-2 text-muted">
                    Verify once as the cardholder.
                    {a.holder?.kycReason ? ` ${a.holder.kycReason}` : ""}
                  </p>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button small onClick={() => account.openCardModal()}>
                    {kyc === "APPROVED" ? "Open card account" : "Set up card account"}
                  </Button>
                  {a.holder?.verificationLink ? (
                    <a href={a.holder.verificationLink} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center rounded-full border border-line px-3.5 text-[13px] font-medium hover:bg-sunk">
                      Finish verification
                    </a>
                  ) : null}
                </div>
                {a.deposits.length ? (
                  <div className="mt-4">
                    <p className="text-[12px] font-medium text-muted">Add money to your card account</p>
                    <ul className="mt-1.5 flex flex-col gap-1.5">
                      {a.deposits.map((d) => (
                        <li key={d.address} className="flex items-center justify-between gap-2 rounded-[10px] bg-sunk/60 px-2.5 py-1.5 text-[12px]">
                          <span>
                            {d.network} <span className="mono text-muted">{shortAddr(d.address, 6)}</span>
                          </span>
                          <CopyButton text={d.address} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            )}
          </Panel>
          )}
          <Panel title="Your wallet">
            {!profile ? (
              <div className="h-24 animate-pulse rounded-[12px] bg-sunk" />
            ) : (
              <div className="text-[14px]">
                
                {payTo === null ? (
                  <>
                  <div className="flex items-center justify-between gap-2 rounded-[12px] bg-sunk/60 px-3 py-2.5">
                    <span className="mono min-w-0 truncate text-[13px]">{profile.payout_wallet ?? "not set"}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      {profile.payout_wallet ? <CopyButton text={profile.payout_wallet} /> : null}
                      <button type="button" className="text-[13px] font-medium underline underline-offset-2" onClick={() => setPayTo(profile.payout_wallet ?? "")}>
                        Change
                      </button>
                    </span>
                  </div>
                  <MoonPayLink />
                  </>
                ) : (
                  <div>
                    <Field label="Solana address" value={payTo} onChange={setPayTo} />
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button small onClick={() => void save({ payout_wallet: payTo })} disabled={!payTo.trim()}>
                        Save
                      </Button>
                      {me?.wallets[0] && me.wallets[0] !== payTo ? (
                        <Button small kind="ghost" onClick={() => setPayTo(me.wallets[0])}>
                          Use my Pollar wallet
                        </Button>
                      ) : null}
                      {solanaDeposit ? (
                        <Button small kind="ghost" onClick={() => setPayTo(solanaDeposit.address)}>
                          Use the card&rsquo;s Solana deposit address
                        </Button>
                      ) : null}
                      <Button small kind="ghost" onClick={() => setPayTo(null)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
                {solanaDeposit && profile.payout_wallet !== solanaDeposit.address ? (
                  <p className="mt-2 text-[12px] text-ok">Your card account takes deposits on Solana: point agents there and every payment funds the cards directly.</p>
                ) : null}

                <ErrorLine>{err}</ErrorLine>
              </div>
            )}
          </Panel>
          <OnchainWallet />
        </div>

        <section className="surface flex flex-col p-5 md:min-h-0 md:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="bento-title text-[17px]">All cards</h2>
          </div>
          <div className="mt-4 md:min-h-0 md:flex-1 md:overflow-y-auto">
            <ApprovalQueue onDecided={() => orders.reload()} />
            {all.length ? (
              <OrdersTable
                orders={all}
                showAgent
                actions={(o) =>
                  o.phase === "failed" && o.tx_ref && !o.card_ref ? (
                    <Button small kind="ghost" onClick={() => void call(`/api/orders/${o.id}/retry`, {}).then(orders.reload, (e) => setErr(e.message))}>
                      Retry
                    </Button>
                  ) : o.phase === "ready" ? (
                    <span className="text-[12px] text-muted">waiting for the agent</span>
                  ) : o.phase === "delivered" ? (
                    <span className="text-[12px] text-muted">opened {ago(o.delivered_at)}</span>
                  ) : null
                }
              />
            ) : (
              <p className="text-[14px] text-muted">No cards yet.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
