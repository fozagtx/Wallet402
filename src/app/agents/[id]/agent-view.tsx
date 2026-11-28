"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { AgentLogo, BRANDS } from "@/components/agent-logo";
import { CardPreview } from "@/components/card-preview";
import { MoonPayLink } from "@/components/moonpay-link";
import { OnchainLimit } from "@/components/onchain";
import { CardWall } from "@/components/card-wall";
import { ClaimPanel } from "@/components/claim-panel";
import { LimitsForm, everyLabel, limitsBody, limitsFrom, periodLabel, type LimitsDraft } from "@/components/limits-form";
import { OrdersTable } from "@/components/orders-table";
import { Button, Container, CopyButton, Empty, ErrorLine, Meter, Panel, SignedOut, StatusPill } from "@/components/shell";
import { WalletQr } from "@/components/wallet-qr";
import { EXPLORER_ADDRESS, USDC_MINT } from "@/lib/config";
import { useApi, useLoad, useOwnerEvents } from "@/lib/client";
import { ago, when } from "@/lib/format";
import { fmtUsd } from "@/lib/money";
import type { Agent, Claim, Group, Order } from "@/lib/types";

type Detail = {
  agent: Agent;
  orders: Order[];
  webhooks: { id: number; event: string; status: number | null; ok: boolean; error: string | null; created_at: string }[];
  webhook_secret: string | null;
  balance: { sol: number; usdc_cents: number } | null;
};

export default function AgentView() {
  const { id } = useParams<{ id: string }>();
  const { call, isAuthenticated } = useApi();
  const router = useRouter();
  const { data, error, reload } = useLoad<Detail>(`/api/agents/${id}`);
  const groups = useLoad<{ groups: Group[] }>("/api/groups");
  useOwnerEvents((e) => ((e.event === "order" && e.payload.agent_id === id) || (e.event === "agent" && e.payload.id === id)) && reload());
  const [claim, setClaim] = useState<Claim | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  if (!isAuthenticated) return <SignedOut what="manage this agent" />;
  if (error && !data)
    return (
      <Container>
        <Empty title="Agent not found">
          {error} <Link href="/agents" className="underline">Back to the fleet</Link>
        </Empty>
      </Container>
    );
  if (!data)
    return (
      <Container>
        <div className="h-10 w-64 animate-pulse rounded-lg bg-sunk" />
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="h-64 animate-pulse rounded-[18px] bg-sunk" />
          <div className="h-64 animate-pulse rounded-[18px] bg-sunk" />
        </div>
      </Container>
    );

  const a = data.agent;
  const run = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(label);
    setErr(null);
    try {
      await fn();
      reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const pay = a.wallet_address ? `solana:${a.wallet_address}?spl-token=${USDC_MINT}&label=${encodeURIComponent(`Top up ${a.name}`)}` : null;

  const newCode = () => void run("pair", async () => setClaim((await call<{ claim: Claim }>(`/api/agents/${id}/pair`, {})).claim));

  return (
    // One screen on desktop: header with every action, then wallet + limits | cards. Only the card list scrolls.
    <div className="mx-auto flex w-full max-w-6xl flex-col px-4 pb-6 md:h-[calc(100dvh-24px)] md:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link href="/agents" className="text-[13px] text-muted hover:text-ink">
            ← Agents
          </Link>
          <h1 className="bento-title mt-1 flex flex-wrap items-center gap-3 text-[clamp(26px,3vw,34px)]">
            <AgentLogo brand={a.brand} name={a.name} size={40} />
            {a.name} <StatusPill status={a.status} />
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            Added {ago(a.created_at)} · last seen {ago(a.last_seen_at)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={a.brand ?? "other"}
            onChange={(e) => void run("brand", () => call(`/api/agents/${id}`, { brand: e.target.value }, "PATCH"))}
            className="min-h-9 rounded-full border border-line bg-surface px-3 text-[13px]"
            aria-label="Which agent is it?"
          >
            {BRANDS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <select
            value={a.group_id ?? ""}
            onChange={(e) => void run("group", () => call(`/api/agents/${id}`, { group_id: e.target.value || null }, "PATCH"))}
            className="min-h-9 rounded-full border border-line bg-surface px-3 text-[13px]"
            aria-label="Group"
          >
            <option value="">No group</option>
            {(groups.data?.groups ?? []).map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          {a.status === "pending" ? null : (
            <Button small kind="ghost" onClick={newCode} disabled={!!busy}>
              Reconnect
            </Button>
          )}
          {a.status === "pending" ? null : a.status === "suspended" ? (
            <Button small onClick={() => void run("status", () => call(`/api/agents/${id}/status`, { status: "active" }))} disabled={!!busy}>
              Resume
            </Button>
          ) : (
            <Button small kind="danger" onClick={() => void run("status", () => call(`/api/agents/${id}/status`, { status: "suspended" }))} disabled={!!busy}>
              Pause
            </Button>
          )}
          <Button
            small
            kind="ghost"
            disabled={!!busy}
            onClick={() => {
              if (!window.confirm(`Delete ${a.name}? It won't be able to buy anything again, and its history is removed.`)) return;
              void run("delete", async () => {
                await call(`/api/agents/${id}`, undefined, "DELETE");
                router.replace("/agents");
              });
            }}
          >
            Delete
          </Button>
        </div>
      </div>
      <ErrorLine>{err}</ErrorLine>

      {a.status === "suspended" ? (
        <p className="mt-3 rounded-full border border-alert/30 bg-alert/5 px-4 py-2 text-[13px] text-alert">
          Paused {ago(a.suspended_at)}. It can’t buy anything until you resume it.
        </p>
      ) : a.status === "pending" && !claim ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-full border border-line bg-surface py-1.5 pl-4 pr-1.5 text-[13px]">
          <span>
            Not connected yet.{a.claim_expires_at ? ` Its code works until ${when(a.claim_expires_at)}.` : ""}
          </span>
          <Button small onClick={newCode} disabled={!!busy}>
            New setup code
          </Button>
        </div>
      ) : null}

      <div className="mt-4 grid grid-cols-1 gap-4 md:min-h-0 md:flex-1 md:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4 md:min-h-0 md:overflow-y-auto">
          {claim ? <ClaimPanel claim={claim} agentName={a.name} onDone={() => setClaim(null)} /> : null}

          <Panel title="Wallet" right={<span className="num text-[20px] font-semibold tracking-[-0.02em]">{data.balance ? fmtUsd(data.balance.usdc_cents) : "—"}</span>}>
            {a.wallet_address && pay ? (
              <div className="flex gap-4">
                <WalletQr text={pay} size={104} label={`QR code to send USDC to ${a.name}'s wallet`} />
                <div className="min-w-0 flex-1">
                  <span className="flex flex-wrap gap-x-3 gap-y-1">
                    <MoonPayLink />
                    <a href="https://faucet.circle.com" target="_blank" rel="noreferrer" className="text-[12px] text-muted underline underline-offset-2 hover:text-ink">Free test USDC</a>
                  </span>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <CopyButton text={a.wallet_address} label="Copy address" />
                    <a href={EXPLORER_ADDRESS(a.wallet_address)} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center rounded-full border border-line px-3 text-[12px] font-medium hover:bg-sunk">
                      Activity
                    </a>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-[13px] text-muted">No wallet yet.</p>
            )}
          </Panel>

          <SpendPanel agent={a} onSaved={reload} />
          <OnchainLimit agent={a} onSaved={reload} />
        </div>

        <section className="surface flex flex-col p-5 md:min-h-0 md:p-6">
          <h2 className="bento-title text-[17px]">Cards</h2>
          <div className="mt-4 md:min-h-0 md:flex-1 md:overflow-y-auto">
            {data.orders.some((o) => o.last4) ? (
              <div className="mb-6">
                <CardWall orders={data.orders} agentName={() => a.name} />
              </div>
            ) : (
              <CardPreview compact applyHref="/cards" amount={fmtUsd(a.per_order_cents)} brand={a.brand} agentName={a.name} />
            )}
            {data.orders.length ? (
              <OrdersTable orders={data.orders} />
            ) : (
              null
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function SpendPanel({ agent: a, onSaved }: { agent: Agent; onSaved: () => void }) {
  const { call } = useApi();
  const [edit, setEdit] = useState<LimitsDraft | null>(null);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Panel
      title={<span className="flex items-center gap-2.5"><AgentLogo brand={a.brand} name={a.name} size={26} />Spending limits</span>}
      right={
        edit ? null : (
          <button type="button" onClick={() => setEdit(limitsFrom(a))} className="text-[13px] font-medium underline underline-offset-2">
            Edit
          </button>
        )
      }
    >
      {edit ? (
        <>
          <LimitsForm value={edit} onChange={setEdit} />
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button
              small
              onClick={() =>
                call(`/api/agents/${a.id}`, limitsBody(edit), "PATCH").then(
                  () => {
                    setEdit(null);
                    setErr(null);
                    onSaved();
                  },
                  (e) => setErr(e.message),
                )
              }
            >
              Save limits
            </Button>
            <Button small kind="ghost" onClick={() => setEdit(null)}>
              Cancel
            </Button>
            <ErrorLine>{err}</ErrorLine>
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-3.5">
          <div>
            <div className="mb-1 flex justify-between text-[13px]">
              <span className="text-muted">{periodLabel(a.limit_days)} · limit {fmtUsd(a.daily_cents)} {everyLabel(a.limit_days)}</span>
              <span className="num">
                {fmtUsd(a.spend.day_cents)} <span className="text-muted">of {fmtUsd(a.daily_cents)}</span>
              </span>
            </div>
            <Meter used={a.spend.day_cents} limit={a.daily_cents} label="Spend in this period" />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-[13px]">
              <span className="text-muted">In total</span>
              <span className="num">
                {fmtUsd(a.spend.lifetime_cents)} <span className="text-muted">of {fmtUsd(a.lifetime_cents)}</span>
              </span>
            </div>
            <Meter used={a.spend.lifetime_cents} limit={a.lifetime_cents} height={14} label="Spend in total" />
          </div>
          <dl className="grid grid-cols-2 gap-3 text-[13px]">
            <div className="rounded-[12px] bg-sunk/60 px-3 py-2">
              <dt className="text-muted">Most per card</dt>
              <dd className="num text-[16px] font-semibold">{fmtUsd(a.per_order_cents)}</dd>
            </div>
            <div className="rounded-[12px] bg-sunk/60 px-3 py-2">
              <dt className="text-muted">Ask me over</dt>
              <dd className="num text-[16px] font-semibold">{a.approval_over_cents === null ? "never" : fmtUsd(a.approval_over_cents)}</dd>
            </div>
          </dl>
        </div>
      )}
    </Panel>
  );
}

