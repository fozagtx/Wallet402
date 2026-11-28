"use client";

import Link from "next/link";
import { usePollar } from "@pollar/react";
import { PublicKey } from "@solana/web3.js";
import { useCallback, useEffect, useState } from "react";
import { Button, CopyButton, ErrorLine, Meter, Panel } from "@/components/shell";
import { useApi, useMe } from "@/lib/client";
import { shortAddr } from "@/lib/format";
import { fmtUsd } from "@/lib/money";
import { buildAddLimit, buildCreateWallet, buildFundVault, buildRemoveLimit, readLimit, signAndSend, vaultBalance, type Period } from "@/lib/squads";
import type { Agent } from "@/lib/types";

const EXPLORER = (a: string) => `https://explorer.solana.com/address/${a}?cluster=devnet`;
const PER: Record<Period, string> = { day: "a day", week: "a week", month: "a month" };

/** The operator's own Solana wallet, and a signer that goes through Pollar. */
function useOperatorSigner() {
  const pollar = usePollar();
  const { me } = useMe();
  const address = me?.wallets[0] ?? null;
  const sign = useCallback(
    async (b64: string) => {
      try {
        return await pollar.getClient().signSolanaTransaction(b64);
      } catch (e) {
        const m = (e as Error).message || "";
        throw new Error(/external|no .*wallet|cannot sign|can't sign/i.test(m) || !m ? "Sign in with a Solana wallet (Phantom or Solflare) to do this. The email wallet can't sign it." : m);
      }
    },
    [pollar],
  );
  return { address, sign };
}

/** Cards page: the operator's Squads wallet, where agents' on-chain allowances come from. */
export function OnchainWallet() {
  const { call } = useApi();
  const { me, setMe } = useMe();
  const { address, sign } = useOperatorSigner();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [bal, setBal] = useState<number | null>(null);
  const [add, setAdd] = useState("10");
  const vault = me?.profile.squads_vault ?? null;

  useEffect(() => {
    if (vault) void vaultBalance(vault).then(setBal);
  }, [vault]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const create = () =>
    run(async () => {
      if (!address) throw new Error("No Solana wallet on this account.");
      const w = await buildCreateWallet(new PublicKey(address));
      await signAndSend(w.tx, sign);
      const r = await call<{ profile: NonNullable<typeof me>["profile"] }>("/api/me", { squads_multisig: w.multisigPda, squads_vault: w.vault }, "PATCH");
      if (me) setMe({ ...me, profile: r.profile });
    });

  const fund = () =>
    run(async () => {
      if (!address || !vault) return;
      const usd = Number(add);
      if (!(usd > 0)) throw new Error("Enter an amount.");
      await signAndSend(await buildFundVault(new PublicKey(address), new PublicKey(vault), Math.round(usd * 100)), sign);
      setBal(await vaultBalance(vault));
    });

  return (
    <Panel title="On-chain wallet" right={<span className="text-[12px] text-muted">Squads · Solana</span>}>
      {!me ? (
        <div className="h-16 animate-pulse rounded-[12px] bg-sunk" />
      ) : !vault ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-muted">Limits Solana enforces itself.</p>
          <Button small onClick={create} disabled={busy}>
            {busy ? "Creating…" : "Create"}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 rounded-[12px] bg-sunk/60 px-3 py-2.5">
            <a href={EXPLORER(vault)} target="_blank" rel="noreferrer" className="mono min-w-0 truncate text-[13px] hover:underline">
              {shortAddr(vault, 6)}
            </a>
            <span className="num shrink-0 text-[15px] font-semibold">{bal === null ? "—" : fmtUsd(bal)}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-muted">$</span>
              <input value={add} onChange={(e) => setAdd(e.target.value)} inputMode="decimal" aria-label="Amount to add" className="num min-h-9 w-24 rounded-full border border-line bg-paper/40 pl-6 pr-3 text-[13px] outline-none focus:border-ink" />
            </span>
            <Button small kind="ghost" onClick={fund} disabled={busy}>
              {busy ? "Adding…" : "Add USDC"}
            </Button>
            <CopyButton text={vault} />
          </div>
        </div>
      )}
      <ErrorLine>{err}</ErrorLine>
    </Panel>
  );
}

/** Agent page: the agent's on-chain allowance from the operator's Squads wallet. */
export function OnchainLimit({ agent: a, onSaved }: { agent: Agent; onSaved: () => void }) {
  const { call } = useApi();
  const { me } = useMe();
  const { address, sign } = useOperatorSigner();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [amount, setAmount] = useState("20");
  const [period, setPeriod] = useState<Period>("week");
  const [left, setLeft] = useState<{ amountCents: number; remainingCents: number } | null>(null);
  const multisigPda = me?.profile.squads_multisig ?? null;

  useEffect(() => {
    if (a.squads_limit) void readLimit(a.squads_limit).then(setLeft);
  }, [a.squads_limit]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const set = () =>
    run(async () => {
      if (!address || !multisigPda || !a.wallet_address) return;
      const cents = Math.round(Number(amount) * 100);
      if (!(cents > 0)) throw new Error("Enter an amount.");
      const l = await buildAddLimit(new PublicKey(address), new PublicKey(multisigPda), new PublicKey(a.wallet_address), cents, period);
      await signAndSend(l.tx, sign);
      await call(`/api/agents/${a.id}`, { squads_limit: l.spendingLimit, squads_limit_cents: cents, squads_period: period }, "PATCH");
    });

  const remove = () =>
    run(async () => {
      if (!address || !multisigPda || !a.squads_limit) return;
      await signAndSend(await buildRemoveLimit(new PublicKey(address), new PublicKey(multisigPda), new PublicKey(a.squads_limit)), sign);
      await call(`/api/agents/${a.id}`, { squads_limit: null }, "PATCH");
      setLeft(null);
    });

  return (
    <Panel title="On-chain limit" right={a.squads_limit ? <a href={EXPLORER(a.squads_limit)} target="_blank" rel="noreferrer" className="text-[12px] text-muted underline underline-offset-2 hover:text-ink">On Solana</a> : <span className="text-[12px] text-muted">Squads</span>}>
      {!multisigPda ? (
        <p className="text-[13px] text-muted">
          <Link href="/cards" className="underline underline-offset-2 hover:text-ink">Create your on-chain wallet</Link> first.
        </p>
      ) : !a.wallet_address ? (
        <p className="text-[13px] text-muted">Connect the agent first.</p>
      ) : a.squads_limit ? (
        <div className="flex flex-col gap-3">
          <div>
            <div className="mb-1.5 flex justify-between text-[13px]">
              <span className="text-muted">
                {fmtUsd(a.squads_limit_cents ?? 0)} {PER[(a.squads_period as Period) ?? "week"]}
              </span>
              <span className="num">{left ? `${fmtUsd(left.remainingCents)} left` : "—"}</span>
            </div>
            <Meter used={left ? left.amountCents - left.remainingCents : 0} limit={left?.amountCents ?? a.squads_limit_cents ?? 1} label="On-chain allowance used" />
          </div>
          <div>
            <Button small kind="ghost" onClick={remove} disabled={busy}>
              {busy ? "Removing…" : "Remove"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-[14px]">
          <span className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-muted">$</span>
            <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" aria-label="Amount" className="num min-h-9 w-20 rounded-full border border-line bg-paper/40 pl-6 pr-3 text-[13px] outline-none focus:border-ink" />
          </span>
          <select value={period} onChange={(e) => setPeriod(e.target.value as Period)} aria-label="Per" className="min-h-9 rounded-full border border-line bg-surface px-3 text-[13px]">
            <option value="day">a day</option>
            <option value="week">a week</option>
            <option value="month">a month</option>
          </select>
          <Button small onClick={set} disabled={busy}>
            {busy ? "Setting…" : "Set on Solana"}
          </Button>
        </div>
      )}
      <ErrorLine>{err}</ErrorLine>
    </Panel>
  );
}
