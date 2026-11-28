"use client";

import { useCallback, useEffect, useState } from "react";
import { usePollar } from "@pollar/react";
import { useDeskState } from "@/components/card-desk";
import { ApprovalQueue } from "@/components/approval-queue";
import { CardPreview } from "@/components/card-preview";
import { CardWall } from "@/components/card-wall";
import { OrdersTable } from "@/components/orders-table";
import { Button, Container, CopyButton, ErrorLine, Field, PageHead, Panel, SignedOut } from "@/components/shell";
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
    <Container>
      <PageHead
        title="Cards"
        sub="When an agent pays, it gets its own Visa card for exactly that amount. Only that agent can see the card number."
        right={
          <span className="flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-2 text-[13px]">
            <span className={`h-2 w-2 rounded-full ${desk.state === "error" ? "bg-alert" : desk.state === "working" ? "bg-[var(--glow-2)]" : "bg-ok"}`} />
            {desk.state === "working" ? "Making a card…" : "Cards are made while this page is open"}
          </span>
        }
      />
      {desk.state === "error" ? (
        <div className="mb-5 rounded-[16px] border border-alert/30 bg-alert/5 px-4 py-3 text-[14px] text-alert">Last card: {desk.message}</div>
      ) : null}

      <ApprovalQueue onDecided={() => orders.reload()} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Panel title="Pollar card account" right={<button type="button" className="text-[13px] underline underline-offset-2" onClick={() => void account.reload()}>Refresh</button>}>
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
                  You verify once as the cardholder; your agents never see your identity or your own cards.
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

        <Panel title="Where agents pay">
          {!profile ? (
            <div className="h-24 animate-pulse rounded-[12px] bg-sunk" />
          ) : (
            <div className="text-[14px]">
              <p className="text-muted">Agents pay you here for each card they get. The money comes straight to you; Wallet402 never holds it.</p>
              {payTo === null ? (
                <div className="mt-3 flex items-center justify-between gap-2 rounded-[12px] bg-sunk/60 px-3 py-2.5">
                  <span className="mono min-w-0 truncate text-[13px]">{profile.payout_wallet ?? "not set"}</span>
                  <button type="button" className="shrink-0 text-[13px] font-medium underline underline-offset-2" onClick={() => setPayTo(profile.payout_wallet ?? "")}>
                    Change
                  </button>
                </div>
              ) : (
                <div className="mt-3">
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
      </div>

      <div className="mt-4">
        {all.some((o) => o.last4) ? (
          <Panel title="Issued cards">
            <CardWall orders={all} />
          </Panel>
        ) : (
          <section className="surface">
            <CardPreview onApply={() => account.openCardModal()} note="Each agent gets its own Visa card, made for exactly what it pays. Apply once as the cardholder; your agents never see your details." />
          </section>
        )}
      </div>

      <div className="mt-4">
        <Panel title="All cards" right={<span className="text-[12px] text-muted">{live ? "live" : "refreshing every 10 s"}</span>}>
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
            <p className="text-[14px] text-muted">No cards yet. They appear here the moment an agent orders one.</p>
          )}
        </Panel>
      </div>
    </Container>
  );
}
