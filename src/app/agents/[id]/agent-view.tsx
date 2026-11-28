"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { CardWall } from "@/components/card-wall";
import { ClaimPanel } from "@/components/claim-panel";
import { LimitsForm, limitsBody, limitsFrom, type LimitsDraft } from "@/components/limits-form";
import { OrdersTable } from "@/components/orders-table";
import { Button, Container, CopyButton, Empty, ErrorLine, Field, Meter, PageHead, Panel, SignedOut, StatusPill } from "@/components/shell";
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
  const group = groups.data?.groups.find((g) => g.id === a.group_id);
  const pay = a.wallet_address ? `solana:${a.wallet_address}?spl-token=${USDC_MINT}&label=${encodeURIComponent(`Top up ${a.name}`)}` : null;

  return (
    <Container>
      <div className="mb-3 text-[13px]">
        <Link href="/agents" className="text-muted hover:text-ink">
          ← Fleet
        </Link>
      </div>
      <PageHead
        title={
          <span className="flex flex-wrap items-center gap-3">
            {a.name} <StatusPill status={a.status} />
          </span>
        }
        sub={`${group ? `${group.name} · ` : ""}Added ${ago(a.created_at)} · last seen ${ago(a.last_seen_at)}`}
        right={
          a.status === "pending" ? null : a.status === "suspended" ? (
            <Button onClick={() => void run("status", () => call(`/api/agents/${id}/status`, { status: "active" }))} disabled={!!busy}>
              Resume agent
            </Button>
          ) : (
            <Button kind="danger" onClick={() => void run("status", () => call(`/api/agents/${id}/status`, { status: "suspended" }))} disabled={!!busy}>
              Suspend agent
            </Button>
          )
        }
      />
      <ErrorLine>{err}</ErrorLine>

      {a.status === "suspended" ? (
        <div className="mb-5 rounded-[16px] border border-alert/30 bg-alert/5 px-4 py-3 text-[14px] text-alert">
          Suspended {ago(a.suspended_at)}. Every purchase is refused with 403, and orders that were waiting were cancelled.
        </div>
      ) : null}

      {claim ? (
        <div className="mb-5">
          <ClaimPanel claim={claim} agentName={a.name} onDone={() => setClaim(null)} />
        </div>
      ) : a.status === "pending" ? (
        <div className="mb-5 rounded-[16px] border border-line bg-surface px-4 py-4 text-[14px]">
          <p className="font-medium">This agent hasn&rsquo;t claimed its code yet.</p>
          <p className="mt-1 text-muted">Codes are shown once. Make a new one to pair it{a.claim_expires_at ? `; the current one works until ${when(a.claim_expires_at)}` : ""}.</p>
          <div className="mt-3">
            <Button small onClick={() => void run("pair", async () => setClaim((await call<{ claim: Claim }>(`/api/agents/${id}/pair`, {})).claim))} disabled={!!busy}>
              New claim code
            </Button>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Panel title="Wallet" right={<span className="text-[12px] text-muted">Open Wallet Standard · Solana devnet</span>}>
          {a.wallet_address && pay ? (
            <div className="flex flex-col gap-4 sm:flex-row">
              <WalletQr text={pay} label={`QR code to send USDC to ${a.name}'s wallet`} />
              <div className="min-w-0 flex-1">
                <div className="flex gap-6">
                  <div>
                    <div className="text-[12px] text-muted">USDC</div>
                    <div className="num text-[22px] font-semibold tracking-[-0.02em]">{data.balance ? fmtUsd(data.balance.usdc_cents) : "—"}</div>
                  </div>
                  <div>
                    <div className="text-[12px] text-muted">SOL</div>
                    <div className="num text-[22px] font-semibold tracking-[-0.02em]">{data.balance ? data.balance.sol.toFixed(3) : "—"}</div>
                  </div>
                </div>
                <div className="mono mt-3 break-all rounded-[10px] bg-sunk/70 px-2.5 py-2 text-[12px]">{a.wallet_address}</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <CopyButton text={a.wallet_address} label="Copy address" />
                  <a href={EXPLORER_ADDRESS(a.wallet_address)} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center rounded-full border border-line px-3 text-[12px] font-medium hover:bg-sunk">
                    Explorer
                  </a>
                </div>
                <p className="mt-3 text-[12px] leading-snug text-muted">
                  Scan to top up from any Solana wallet. Devnet USDC: faucet.circle.com. The agent needs no SOL: the x402 facilitator pays the fee.
                </p>
              </div>
            </div>
          ) : (
            <p className="text-[14px] text-muted">The agent creates its own wallet when it claims its code.</p>
          )}
        </Panel>

        <SpendPanel agent={a} onSaved={reload} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <Panel title="Pairing">
          <dl className="grid grid-cols-[110px_1fr] gap-y-2 text-[13px]">
            <dt className="text-muted">API key</dt>
            <dd className="mono">{a.api_key_prefix ? `${a.api_key_prefix}…` : "not issued"}</dd>
            <dt className="text-muted">Card key</dt>
            <dd className="mono truncate">{a.seal_public_key ? `X25519 ${a.seal_public_key.slice(0, 12)}…` : "none"}</dd>
            <dt className="text-muted">Group</dt>
            <dd>
              <select
                value={a.group_id ?? ""}
                onChange={(e) => void run("group", () => call(`/api/agents/${id}`, { group_id: e.target.value || null }, "PATCH"))}
                className="min-h-9 rounded-lg border border-line bg-paper/40 px-2 text-[13px]"
                aria-label="Group"
              >
                <option value="">No group</option>
                {(groups.data?.groups ?? []).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </dd>
          </dl>
          <p className="mt-3 text-[12px] leading-snug text-muted">
            Card numbers are sealed to the agent&rsquo;s card key in your browser; Wallet402 only stores ciphertext. Re-pairing issues a new API key and replaces the wallet and card key.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button small kind="ghost" onClick={() => void run("pair", async () => setClaim((await call<{ claim: Claim }>(`/api/agents/${id}/pair`, {})).claim))} disabled={!!busy}>
              Re-pair agent
            </Button>
            <Button
              small
              kind="danger"
              disabled={!!busy}
              onClick={() => {
                if (!window.confirm(`Delete ${a.name}? Its API key stops working and its orders are removed.`)) return;
                void run("delete", async () => {
                  await call(`/api/agents/${id}`, undefined, "DELETE");
                  router.replace("/agents");
                });
              }}
            >
              Delete
            </Button>
          </div>
        </Panel>

        <WebhookPanel agent={a} secret={data.webhook_secret} deliveries={data.webhooks} onSaved={reload} />
      </div>

      <div className="mt-4">
        <Panel title="Cards">
          {data.orders.some((o) => o.last4) ? (
            <div className="mb-6">
              <CardWall orders={data.orders} agentName={() => a.name} />
            </div>
          ) : null}
          {data.orders.length ? <OrdersTable orders={data.orders} /> : <p className="text-[14px] text-muted">No orders yet.</p>}
        </Panel>
      </div>
    </Container>
  );
}

function SpendPanel({ agent: a, onSaved }: { agent: Agent; onSaved: () => void }) {
  const { call } = useApi();
  const [edit, setEdit] = useState<LimitsDraft | null>(null);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Panel
      title="Spending limits"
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
        <div className="flex flex-col gap-4">
          <div>
            <div className="mb-1 flex justify-between text-[13px]">
              <span className="text-muted">Last 24 hours</span>
              <span className="num">
                {fmtUsd(a.spend.day_cents)} <span className="text-muted">of {fmtUsd(a.daily_cents)}</span>
              </span>
            </div>
            <Meter used={a.spend.day_cents} limit={a.daily_cents} label="Spend in the last 24 hours" />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-[13px]">
              <span className="text-muted">Lifetime</span>
              <span className="num">
                {fmtUsd(a.spend.lifetime_cents)} <span className="text-muted">of {fmtUsd(a.lifetime_cents)}</span>
              </span>
            </div>
            <Meter used={a.spend.lifetime_cents} limit={a.lifetime_cents} label="Lifetime spend" />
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
          <p className="text-[12px] text-muted">Over a limit, the agent gets a 403 with what&rsquo;s left. Each card is also capped at its own value by the card network.</p>
        </div>
      )}
    </Panel>
  );
}

function WebhookPanel({ agent: a, secret, deliveries, onSaved }: { agent: Agent; secret: string | null; deliveries: Detail["webhooks"]; onSaved: () => void }) {
  const { call } = useApi();
  const [url, setUrl] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Panel title="Webhook">
      {url !== null ? (
        <>
          <Field label="URL" value={url} onChange={setUrl} placeholder="https://agent.example.com/wallet402" inputMode="url" />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              small
              onClick={() =>
                call(`/api/agents/${a.id}`, { webhook_url: url.trim() || null }, "PATCH").then(
                  () => {
                    setUrl(null);
                    setErr(null);
                    onSaved();
                  },
                  (e) => setErr(e.message),
                )
              }
            >
              Save
            </Button>
            <Button small kind="ghost" onClick={() => setUrl(null)}>
              Cancel
            </Button>
            <ErrorLine>{err}</ErrorLine>
          </div>
        </>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <span className="mono min-w-0 truncate text-[13px]">{a.webhook_url ?? <span className="font-sans text-muted">None: the agent polls instead.</span>}</span>
          <button type="button" onClick={() => setUrl(a.webhook_url ?? "")} className="shrink-0 text-[13px] font-medium underline underline-offset-2">
            {a.webhook_url ? "Change" : "Add"}
          </button>
        </div>
      )}
      {secret ? (
        <div className="mt-3 flex items-center gap-2 text-[12px]">
          <span className="text-muted">Signing secret</span>
          <span className="mono min-w-0 truncate">{show ? secret : "••••••••••••"}</span>
          <button type="button" className="underline underline-offset-2" onClick={() => setShow((v) => !v)}>
            {show ? "Hide" : "Show"}
          </button>
          {show ? <CopyButton text={secret} /> : null}
        </div>
      ) : null}
      <p className="mt-2 text-[12px] text-muted">
        Signed with <span className="mono">Wallet402-Signature: t=…,v1=HMAC-SHA256</span>. Sent for approvals, rejections, cancellations and ready cards.
      </p>
      {deliveries.length ? (
        <ul className="mt-3 flex flex-col gap-1 text-[12px]">
          {deliveries.map((d) => (
            <li key={d.id} className="flex justify-between gap-2 border-b border-dashed border-line py-1 last:border-0">
              <span className="mono">{d.event}</span>
              <span className={d.ok ? "text-ok" : "text-alert"}>
                {d.ok ? d.status : d.error ?? d.status} · {ago(d.created_at)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </Panel>
  );
}
