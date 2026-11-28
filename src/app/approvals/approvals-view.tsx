"use client";

import Link from "next/link";
import { useState } from "react";
import { OrdersTable } from "@/components/orders-table";
import { Button, Container, Empty, ErrorLine, PageHead, Panel, SignedOut } from "@/components/shell";
import { useApi, useInterval, useLive, useLoad, useOwnerEvents } from "@/lib/client";
import { ago } from "@/lib/format";
import { fmtUsd } from "@/lib/money";
import type { Agent, Order } from "@/lib/types";

export default function ApprovalsView() {
  const { call, isAuthenticated } = useApi();
  const queue = useLoad<{ orders: Order[] }>("/api/orders?phase=awaiting_approval");
  const decided = useLoad<{ orders: Order[] }>("/api/orders?phase=awaiting_payment,paid,issuing,ready,delivered,rejected&limit=15");
  const fleet = useLoad<{ agents: Agent[] }>("/api/agents");
  const live = useLive();
  const reloadAll = () => {
    queue.reload();
    decided.reload();
    fleet.reload();
  };
  useOwnerEvents((e) => (e.event === "order" || e.event === "agent") && reloadAll());
  useInterval(reloadAll, live ? 60_000 : 10_000);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<{ id: string; msg: string } | null>(null);

  if (!isAuthenticated) return <SignedOut what="approve purchases" />;

  const agentOf = (id: string) => fleet.data?.agents.find((a) => a.id === id);
  async function decide(o: Order, approve: boolean) {
    setBusy(o.id);
    setErr(null);
    try {
      await call(`/api/orders/${o.id}/decision`, { approve, note: notes[o.id] ?? "" });
      reloadAll();
    } catch (e) {
      setErr({ id: o.id, msg: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  const orders = queue.data?.orders ?? null;
  return (
    <Container>
      <PageHead
        title="Approvals"
        sub="Cards over an agent's approval threshold wait here. Approve and the agent is told over its webhook at once, then pays from its own wallet."
      />
      <ErrorLine>{queue.error}</ErrorLine>

      {orders === null ? (
        <div className="h-32 animate-pulse rounded-[18px] bg-sunk" />
      ) : orders.length === 0 ? (
        <Empty title="Nothing waiting">Set &ldquo;Ask me for cards over&rdquo; on an agent to route bigger purchases here.</Empty>
      ) : (
        <ul className="flex flex-col gap-3">
          {orders.map((o) => {
            const a = agentOf(o.agent_id);
            const left = a ? Math.min(a.daily_cents - a.spend.day_cents, a.lifetime_cents - a.spend.lifetime_cents) : null;
            return (
              <li key={o.id} className="surface p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="num text-[28px] font-semibold leading-none tracking-[-0.03em]">{fmtUsd(o.amount_cents)}</p>
                    <p className="mt-2 text-[14px]">
                      <Link href={`/agents/${o.agent_id}`} className="font-semibold hover:underline">
                        {o.agents?.name ?? "Agent"}
                      </Link>{" "}
                      <span className="text-muted">wants a card · {ago(o.created_at)}</span>
                    </p>
                    <p className="mt-1 max-w-xl text-[15px] text-ink/85">{o.purpose ? `“${o.purpose}”` : <span className="text-muted">No purpose given.</span>}</p>
                    {a ? (
                      <p className="mt-2 text-[12px] text-muted">
                        Threshold {a.approval_over_cents === null ? "—" : fmtUsd(a.approval_over_cents)} · spent {fmtUsd(a.spend.day_cents)} of {fmtUsd(a.daily_cents)} in 24 h ·{" "}
                        {left !== null && left < o.amount_cents ? <span className="text-alert">over what&rsquo;s left ({fmtUsd(Math.max(left, 0))})</span> : <>{fmtUsd(Math.max(left ?? 0, 0))} left</>}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
                    <input
                      value={notes[o.id] ?? ""}
                      onChange={(e) => setNotes((n) => ({ ...n, [o.id]: e.target.value }))}
                      placeholder="Note to the agent (optional)"
                      aria-label="Note to the agent"
                      className="min-h-10 w-full rounded-full border border-line bg-paper/40 px-4 text-[13px] outline-none focus:border-ink sm:w-64"
                    />
                    <div className="flex gap-2">
                      <Button kind="danger" small disabled={busy === o.id} onClick={() => void decide(o, false)}>
                        Reject
                      </Button>
                      <Button small disabled={busy === o.id} onClick={() => void decide(o, true)}>
                        Approve
                      </Button>
                    </div>
                  </div>
                </div>
                {err?.id === o.id ? (
                  <div className="mt-3">
                    <ErrorLine>{err.msg}</ErrorLine>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {decided.data?.orders.some((o) => o.decided_at) ? (
        <div className="mt-8">
          <Panel title="Recently decided">
            <OrdersTable orders={decided.data.orders.filter((o) => o.decided_at)} showAgent />
          </Panel>
        </div>
      ) : null}
    </Container>
  );
}
